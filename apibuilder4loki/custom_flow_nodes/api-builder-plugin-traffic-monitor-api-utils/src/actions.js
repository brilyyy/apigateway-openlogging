/**
 * Traffic Monitor API Utilities — Loki Version
 * Builds LogQL queries instead of Elasticsearch DSL.
 */

/**
 * Build a LogQL query for the traffic monitor search endpoint.
 * Replaces the ES bool/filter query builder.
 *
 * @param {object} params - Request parameters (field, value, protocol, ago, count, op, region)
 * @param {string} serviceID - Gateway service ID
 * @param {object} gatewayTopology - Gateway topology info
 * @param {string} region - Optional region filter
 * @returns {object} { logql, limit }
 */
async function handleFilterFields(parameters, options) {
	const { params, serviceID, gatewayTopology, region } = parameters;
	const { logger } = options;
	if (!params) {
		throw new Error('Missing required parameter: params');
	}

	if (params.protocol == 'filetransfer') {
		params.protocol = 'fileTransfer';
	}

	// Normalize field/value arrays
	if (typeof params.field == 'undefined') params.field = [];
	if (typeof params.field == 'string') params.field = [params.field];
	if (typeof params.value === 'undefined') params.value = [];
	if (typeof params.value == 'string') params.value = [params.value];

	// Map field names to Loki JSON-extracted field names
	const fieldMap = {
		uri: 'http_uri',
		wafStatus: 'http_waf_status',
		finalStatus: 'final_status',
		remotePort: 'http_remote_port',
		remoteName: 'http_remote_name',
		localAddr: 'http_local_addr',
		status: 'http_status',
		subject: 'http_auth_subject',
		sslsubject: 'http_ssl_subject',
		operation: 'method',
		localPort: 'http_local_port',
		method: 'http_method',
		correlationId: 'correlationId',
		serviceName: 'service',
		servicetype: 'servicetype',
		vhost: 'http_vhost',
		// JMS fields
		jmsDeliveryMode: 'jmsDeliveryMode',
		jmsDestination: 'jmsDestination',
		jmsMessageID: 'jmsMessageID',
		jmsPriority: 'jmsPriority',
		jmsRedelivered: 'jmsRedelivered',
		jmsReplyTo: 'jmsReplyTo',
		jmsStatus: 'jmsStatus',
		jmsType: 'jmsType'
	};

	// Build LogQL pipeline stages
	const filters = [];
	const labelFilters = []; // low-cardinality → label filters
	const lineFilters = [];  // high-cardinality → line filter or json filter

	// Map request fields to Loki filters
	params.field.forEach(function (fieldEntry, index) {
		const lokiField = fieldMap[fieldEntry];
		const value = params.value[index];
		if (!lokiField || !value) return;

		if (fieldEntry === 'status') {
			// Handle status code patterns: 200, !500, 2xx, !4xx
			addStatusFilter(filters, value, lokiField);
		} else if (fieldEntry === 'correlationId') {
			// Low cardinality — use label filter
			labelFilters.push(`${lokiField}="${value}"`);
		} else if (['method', 'finalStatus', 'http_method'].includes(fieldEntry)) {
			// Low cardinality — use label filter
			labelFilters.push(`${lokiField}="${value}"`);
		} else {
			// High cardinality — use line filter (contains match)
			lineFilters.push(`${lokiField}=~"${escapeRegex(value)}"`);
		}
	});

	// Protocol filter
	let protocol = params.protocol || 'http';
	if (protocol === 'http') {
		labelFilters.push('protocol=~"http|https"');
	} else {
		labelFilters.push(`protocol="${protocol}"`);
	}

	// Region filter
	if (region) {
		labelFilters.push(`gateway_region="${region}"`);
	}

	// ServiceId filter
	if (serviceID && gatewayTopology) {
		// ponytail: simplified serviceId handling, EMT mode can be added if needed
		labelFilters.push(`service_id="${serviceID}"`);
	}

	// Duration filter — stored for client-side numeric comparison (Loki label filters are string-based)
	params.field.forEach(function (entry, index) {
		if (entry === 'duration') {
			const value = params.value[index];
			params._durationFilter = parseInt(value);
		}
	});

	// Time range filter (ago)
	let start;
	if (params.ago) {
		start = convertAgoToNs(params.ago, logger);
	}

	// Timestamp range filter
	params.field.forEach(function (entry, index) {
		if (entry === 'timestamp') {
			const begin = params.value[index];
			const end = params.value[index + 1];
			if (begin && end) {
				start = begin + '000000'; // ms → ns
			}
		}
	});

	// Build the LogQL query
	let logql = '{job="apigw/opentraffic"}';

	// Add label filters to stream selector
	if (labelFilters.length > 0) {
		logql = `{job="apigw/opentraffic", ${labelFilters.join(', ')}}`;
	}

	// Add JSON parser
	logql += ' | json';

	// Add line filters
	filters.forEach(f => logql += ` | ${f}`);
	lineFilters.forEach(f => logql += ` | ${f}`);

	// Add timestamp filter via Loki's native time params
	if (start) {
		params._lokiStart = start;
	}

	logger.info(`Loki LogQL query: ${logql}`);
	return { logql, limit: parseInt(params.count) || 1000, start: params._lokiStart, durationFilter: params._durationFilter };
}

/**
 * Build a LogQL query for single-document lookups (getinfo, circuitpath, payload).
 * All these query by correlationId.
 *
 * @param {object} params - Request parameters
 * @param {string} stream - Loki stream selector
 * @returns {object} { logql, limit }
 */
async function createCircuitPathQuery(parameters, options) {
	const { params, user, authzConfig, gatewayTopology } = parameters;
	const { logger } = options;
	if (!params) {
		throw new Error('Missing required parameter: params');
	}
	if (!params.correlationID) {
		throw new Error('Missing required parameter: params.correlationID');
	}

	let labelFilters = [`correlationId="${params.correlationID}"`];

	// ServiceId filter (skip if EMT mode)
	if (gatewayTopology && !gatewayTopology.emtEnabled && params.serviceID) {
		labelFilters.push(`service_id="${params.serviceID}"`);
	}

	// Authorization: org-based filter
	if (user && authzConfig && !user.gatewayManager.isUnrestricted && authzConfig.enableUserAuthorization !== false) {
		if (authzConfig.apimanagerOrganization && authzConfig.apimanagerOrganization.enabled) {
			if (user.apiManager.role !== 'admin') {
				labelFilters.push(`org="${user.apiManager.organizationName}"`);
			}
		}
	}

	const logql = `{job="apigw/opentraffic", ${labelFilters.join(', ')}} | json`;
	logger.info(`Loki LogQL query (circuitpath): ${logql}`);
	return { logql, limit: 10 };
}

/**
 * Format Loki search results into the traffic monitor search response format.
 * Replaces the JavaScript flow node that formats ES hits.
 *
 * @param {Array} lokiResults - Parsed Loki results from LokiClient
 * @param {string} protocol - Protocol type (http, fileTransfer, jms)
 * @returns {object} { processId, data: [...] }
 */
function formatSearchResults(lokiResults, protocol) {
	const result = { processId: '', data: [] };

	for (const entry of lokiResults) {
		const source = entry.parsed || {};
		const dataObject = {};
		dataObject.correlationId = source.correlationId || entry.labels.correlationId;
		dataObject.timestamp = entry.timestamp;
		if (source.serviceContext) {
			dataObject.serviceName = source.serviceContext.service;
			dataObject.operation = source.serviceContext.method;
		} else {
			dataObject.serviceName = source.service;
			dataObject.operation = source.method;
		}
		dataObject.type = protocol;

		switch (protocol) {
			case 'http':
				formatHttpFields(dataObject, source);
				break;
			case 'fileTransfer':
				formatFiletransferFields(dataObject, source);
				break;
			case 'jms':
				formatJMSFields(dataObject, source);
				break;
		}
		result.data.push(dataObject);
	}
	return result;
}

function formatHttpFields(dataObject, source) {
	const http = source.http || source.transactionElement?.protocolInfo?.http || {};
	dataObject.statustext = http.statusText || source.http_status_text;
	dataObject.method = http.method || source.http_method;
	dataObject.status = http.status || source.http_status;
	dataObject.wafStatus = http.wafStatus || source.http_waf_status;
	dataObject.subject = http.authSubjectId || source.http_auth_subject;
	dataObject.sslsubject = http.sslSubject || source.http_ssl_subject;
	dataObject.localPort = http.localPort || source.http_local_port;
	dataObject.uri = http.uri || source.http_uri;
	dataObject.vhost = http.vhost || source.http_vhost;
	dataObject.duration = source.duration;
	dataObject.finalStatus = source.finalStatus || source.final_status;
	dataObject.bytesReceived = http.bytesReceived || source.bytes_recv;
	dataObject.bytesSent = http.bytesSent || source.bytes_sent;
	dataObject.remoteName = http.remoteName || source.http_remote_name;
	dataObject.remoteAddr = http.remoteAddr || source.remote_addr;
	dataObject.remotePort = http.remotePort || source.http_remote_port;
}

function formatFiletransferFields(dataObject, source) {
	const ft = source.fileTransfer || {};
	dataObject.remoteAddr = ft.remoteAddr || source.remote_addr;
	dataObject.uploadFile = ft.uploadFile;
	dataObject.direction = ft.direction;
	dataObject.servicetype = ft.serviceType;
	dataObject.size = ft.size;
	dataObject.duration = source.duration;
	dataObject.subject = ft.authSubjectId;
	dataObject.finalStatus = source.finalStatus || source.final_status;
}

function formatJMSFields(dataObject, source) {
	const jms = source.jms || {};
	dataObject.jmsMessageID = jms.jmsMessageID;
	dataObject.jmsCorrelationID = jms.jmsCorrelationID;
	dataObject.jmsDestination = jms.jmsDestination;
	dataObject.jmsProviderURL = jms.jmsProviderURL;
	dataObject.jmsDeliveryMode = jms.jmsDeliveryMode;
	dataObject.jmsPriority = jms.jmsPriority;
	dataObject.jmsReplyTo = jms.jmsReplyTo;
	dataObject.jmsRedelivered = jms.jmsRedelivered;
	dataObject.jmsTimestamp = jms.jmsTimestamp;
	dataObject.jmsExpiration = jms.jmsExpiration;
	dataObject.jmsType = jms.jmsType;
	dataObject.jmsStatus = jms.jmsStatus;
	dataObject.jmsStatusText = jms.jmsStatusText;
	dataObject.duration = source.duration;
	dataObject.subject = jms.authSubjectId;
	dataObject.finalStatus = source.finalStatus || source.final_status;
}

/**
 * Format Loki getinfo results.
 * Extracts transactionElements from the parsed log entry.
 */
function formatGetInfoResults(lokiResults, params) {
	if (!lokiResults || lokiResults.length === 0) {
		return { hits: { hits: [] } };
	}
	// Return in ES-compatible format for existing getTransactionElementLegInfo
	const entry = lokiResults[0];
	const source = entry.parsed || {};
	return {
		hits: {
			hits: [{
				_source: {
					correlationId: source.correlationId,
					'@timestamp': new Date(entry.timestamp).toISOString(),
					transactionElements: source.transactionElements || source.transaction_element
				}
			}]
		}
	};
}

/**
 * Format Loki trace results.
 */
function formatTraceResults(lokiResults) {
	const results = [];
	for (const entry of lokiResults) {
		const parsed = entry.parsed || {};
		const level = parsed.level || entry.labels.level || 'INFO';
		const message = parsed.message || parsed.body || entry.line;
		// Calculate depth from leading whitespace
		const depth = (message.match(/^(\s*)/)[1].length / 4) | 0;
		results.push({
			level: level,
			type: 'trace',
			time: entry.timestamp,
			depth: depth,
			text: message.trim()
		});
	}
	return results;
}

function addStatusFilter(filters, statusCodeFilter, field) {
	if (!statusCodeFilter) return;
	if (!statusCodeFilter.match(/^!?[0-9x]{3}$/)) {
		throw new Error(`Unsupported status code filter: ${statusCodeFilter}`);
	}
	let negate = false;
	if (statusCodeFilter.startsWith('!')) {
		negate = true;
		statusCodeFilter = statusCodeFilter.replace('!', '');
	}
	let startValue, endValue;
	if (statusCodeFilter.indexOf('x') === -1) {
		startValue = parseInt(statusCodeFilter);
		endValue = parseInt(statusCodeFilter);
	} else {
		startValue = parseInt(statusCodeFilter.replace(/x/g, '0'));
		endValue = parseInt(statusCodeFilter.replace(/x/g, '9'));
	}
	if (negate) {
		filters.push(`${field} < ${startValue} or ${field} > ${endValue}`);
	} else {
		filters.push(`${field} >= ${startValue} and ${field} <= ${endValue}`);
	}
}

function convertAgoToNs(ago, logger) {
	const diff = parseInt(ago.substring(0, ago.length - 1));
	const now = new Date();
	if (ago.endsWith('m')) {
		now.setMinutes(now.getMinutes() - diff);
	} else if (ago.endsWith('h')) {
		now.setHours(now.getHours() - diff);
	} else {
		logger.error(`Error converting ago: ${ago}`);
		return undefined;
	}
	return (now.getTime() * 1e6).toString(); // ms → ns
}

function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
	handleFilterFields,
	createCircuitPathQuery,
	getTransactionElementLegInfo: async function (params, options) {
		// This function remains unchanged — it operates on already-fetched data
		const { transactionElements, legIdParam, detailsParam, sheadersParam, rheadersParam, correlationId, timestamp } = params;
		const { logger } = options;
		var resultLegs = [];
		if (!transactionElements) throw new Error('Missing required parameter: transactionElements');
		if (legIdParam == undefined) throw new Error('Missing required parameter: legIdParam');
		if (detailsParam == undefined) throw new Error('Missing required parameter: detailsParam');
		if (sheadersParam == undefined) throw new Error('Missing required parameter: sheadersParam');
		if (rheadersParam == undefined) throw new Error('Missing required parameter: rheadersParam');
		if (!correlationId) throw new Error('Missing required parameter: correlationId');
		if (!timestamp) throw new Error('Missing required parameter: timestamp');

		for (var item in transactionElements) {
			let sourceLeg = transactionElements[item];
			let resultLeg = { details: null, rheaders: null, sheaders: null };
			if (legIdParam != '*' && legIdParam != sourceLeg.leg) continue;
			if (detailsParam == '1') await _addLegDetails(sourceLeg, resultLeg, correlationId, timestamp, logger);
			if (rheadersParam == '1') await _addFormattedHeaders(sourceLeg, resultLeg, correlationId, 'received', logger);
			if (sheadersParam == '1') await _addFormattedHeaders(sourceLeg, resultLeg, correlationId, 'sent', logger);
			if (legIdParam != '*') return resultLeg;
			resultLegs[sourceLeg.leg] = resultLeg;
		}
		for (var i = 0; i < resultLegs.length; i++) {
			if (resultLegs[i] == null) resultLegs[i] = { details: {}, rheaders: [], sheaders: [] };
		}
		return resultLegs;
	},
	formatSearchResults,
	formatGetInfoResults,
	formatTraceResults
};

// Helper functions for getTransactionElementLegInfo (unchanged from original)
async function _addFormattedHeaders(sourceLeg, resultLeg, correlationId, direction, logger) {
	let rawHeader = [];
	try {
		if (direction == 'received') {
			if (!sourceLeg.protocolInfo.recvHeader) return;
			rawHeader = sourceLeg.protocolInfo.recvHeader.split('\r\n');
		} else {
			if (!sourceLeg.protocolInfo.sentHeader) return;
			rawHeader = sourceLeg.protocolInfo.sentHeader.split('\r\n');
		}
		let attributes = [];
		rawHeader.forEach(function (item, index) {
			if (index != 0) {
				let attribObj = {};
				let n = item.indexOf(':');
				let attribName = item.substr(0, n).toString();
				let atrribValue = item.substr(n + 1).trim();
				if (attribName.length != 0) {
					attribObj[attribName] = atrribValue;
					attributes.push(attribObj);
				}
			}
		});
		if (direction == 'received') resultLeg.rheaders = attributes;
		else resultLeg.sheaders = attributes;
	} catch (err) {
		logger.error(`Error adding details for leg: ${sourceLeg.leg} of transaction: ${correlationId} (Header). Error: ${err}`);
	}
}

async function _addLegDetails(sourceLeg, resultLeg, correlationId, timestamp, logger) {
	try {
		var details = {};
		if (sourceLeg.protocolInfo.http) {
			details = { ...sourceLeg.protocolInfo.http };
			if (!sourceLeg.protocolInfo.http.vhost) details.vhost = null;
			details.statustext = sourceLeg.protocolInfo.http.statusText;
			details.subject = sourceLeg.protocolInfo.http.authSubjectId;
			details.type = 'http';
		} else if (sourceLeg.protocolInfo.jms) {
			details = { ...sourceLeg.protocolInfo.jms };
			if (!sourceLeg.protocolInfo.jms.jmsStatusText) details.jmsStatusText = null;
			details.type = 'jms';
		} else {
			logger.error(`Cannot get protocolInfo details from object: ${JSON.stringify(sourceLeg.protocolInfo)}`);
		}
		details.leg = sourceLeg.leg;
		details.timestamp = Date.parse(timestamp);
		details.duration = sourceLeg.duration;
		details.correlationId = correlationId;
		details.serviceName = sourceLeg.serviceName;
		details.operation = sourceLeg.operation;
		details.finalStatus = typeof sourceLeg.finalStatus === 'undefined' ? null : sourceLeg.finalStatus;
		resultLeg.details = details;
	} catch (err) {
		logger.error(`Error adding details for leg: ${sourceLeg.leg} of transaction: ${correlationId} (Leg-Details). Error: ${err}`);
	}
}

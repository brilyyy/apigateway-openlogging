const os = require("os");
/**
 * Action method.
 *
 * @param {object} params - A map of all the parameters passed from the flow.
 * @param {object} options - The additional options provided from the flow
 *	 engine.
 * @param {object} options.pluginConfig - The service configuration for this
 *	 plugin from API Builder config.pluginConfig['api-builder-plugin-pluginName']
 * @param {object} options.logger - The API Builder logger which can be used
 *	 to log messages to the console. When run in unit-tests, the messages are
 *	 not logged.  If you wish to test logging, you will need to create a
 *	 mocked logger (e.g. using `simple-mock`) and override in
 *	 `MockRuntime.loadPlugin`.  For more information about the logger, see:
 *	 https://docs.axway.com/bundle/API_Builder_4x_allOS_en/page/logging.html
 * @param {*} [options.pluginContext] - The data provided by passing the
 *	 context to `sdk.load(file, actions, { pluginContext })` in `getPlugin`
 *	 in `index.js`.
 * @return {*} The response value (resolves to "next" output, or if the method
 *	 does not define "next", the first defined output).
 */
async function getIndexConfig(params, options) {
	const { data, indexConfigs } = params;
	const { logger } = options;
	if (!data) {
		throw new Error('Missing required parameter: data');
	}
	if (!indexConfigs) {
		throw new Error('Missing required parameter: indexConfigs');
	}

	var indexConfig;
	var indexName;
	if(data.indexName != undefined) {
		logger.debug(`Index-Name: ${data.indexName} taken from variable: data.indexName`);
		indexName = data.indexName;
	} else if (data.params != undefined && data.params.indexName != undefined) {
		logger.debug(`Index-Name: ${data.params.indexName} taken from variable: data.params.indexName`);
		indexName = data.params.indexName;
	} else {
	  throw new Error("No indexname given. You must either give it a params.indexName or indexName");
	}
	indexConfig = indexConfigs[indexName];
	if(indexConfig == undefined) {
	  throw new Error(`No index configuration found with name: ${indexName}`);
	}
	// Add some default to avoid file read to fail
	if(indexConfig.rollup == undefined || indexConfig.rollup.config == undefined) {
		indexConfig.rollup = { config: "NotSet" } ;
	}
	if(indexConfig.ilm == undefined || indexConfig.ilm.config == undefined) {
		indexConfig.ilm = { config: "NotSet" } ;
	}
	// Additionally add the name to the indexConfig
	indexConfig.name = indexName;
	return indexConfig;
}

async function getIndicesForLogtype(params, options) {
	const { logtype, indexConfigs } = params;
	const { logger } = options;
	if (!logtype) {
		throw new Error('Missing required parameter: logtype');
	}
	if (!indexConfigs) {
		throw new Error('Missing required parameter: indexConfigs');
	}

	var indicesForLogType = {};
	for (const [indexName, indexConfig] of Object.entries(indexConfigs)) {
		if(indexConfig.logType!=undefined && indexConfig.logType==logtype) {
			indicesForLogType[indexName] = indexConfig;
		}
	}
	if(Object.values(indicesForLogType).length==0) {
		throw new Error(`No indices configured for logtype: ${logtype}`);
	}
	return indicesForLogType;
}

async function getPayloadFilename(params, options) {
	const { trafficDetails, correlationId, legNo, direction, region } = params;
	const { logger } = options;
	if (!trafficDetails) {
		throw new Error('Missing required parameter: trafficDetails');
	}
	if (typeof(trafficDetails) != 'object') {
		throw new Error('TrafficDetails must be an object');
	}
	if (!correlationId) {
		throw new Error('Missing required parameter: correlationId');
	}
	if (!legNo) {
		throw new Error('Missing required parameter: legNo');
	}
	if (!direction) {
		throw new Error('Missing required parameter: direction');
	}
	if(direction != "sent" && direction != "received") {
		throw new Error('Parameter: direction must be either sent or received.');
	}
	if(trafficDetails.body?.hits?.hits?.length == 0) {
		return options.setOutput('noAccess', `No access as traffic details contains no hit.`);
	}
	if(trafficDetails.body?.hits?.hits?.length > 1) {
		logger.warn(`Expected one Traffic-Details document for correlationId: ${correlationId} returned from Elasticsearch, but got: ${trafficDetails.body.hits.hits.length}. Using first document.`);
		logger.warn(`Returned Traffic-Details: ${JSON.stringify(trafficDetails)}`);
	}
	if(!trafficDetails.body.hits.hits[0]._source.transactionElements) {
		throw new Error(`Traffic-Details source must contain transactionElements.`);
	}
	if(!trafficDetails.body.hits.hits[0]._source.transactionElements[`leg${legNo}`]) {
		throw new Error(`No TransactionElement found with legNo: ${legNo}`);
	}
	var details = trafficDetails.body.hits.hits[0]._source;
	if(details.correlationId != correlationId) {
		throw new Error(`Traffic-Details correlationID: ${details.correlationId} does not match to correlationId: ${correlationId}`);
	}
	var transactionElement = details.transactionElements[`leg${legNo}`];
	var protocolInfo = transactionElement.protocolInfo;
	var filename;
	if(direction == "received") {
		filename = protocolInfo["recvPayload"]
	} else {
		filename = protocolInfo["sentPayload"]
	}
	if(!filename) {
		options.logger.debug(`No filename found for direction: ${direction} in protocolInfo: ${JSON.stringify(protocolInfo)}`);
		return options.setOutput('notFound', `No payload ${direction} for transaction: ${correlationId} on legNo: ${legNo}`);
	}
	// Example:
	// file:///opt/Axway/APIM/apigateway/logs/payloads/2020-07-03/08.55/0455ff5e82267be8182a553d-1-received
	var regex = /.*\/(\d{4}-\d{2}-\d{2}\/\d{2}\.\d{2}\/.*-\d+-(?:sent|received))/;
	var match = regex.exec(filename);
	if(match == null) {
		throw new Error(`Cannot parse given filename: '${filename}'`);
	}
	// 2020-07-03/08.55/0455ff5e82267be8182a553d-1-received
	var extractedFileName = match[1];
	if(region) {
		extractedFileName = region.toLowerCase() + "/" + extractedFileName;
	}
	return extractedFileName;
}

async function getHostname(params, options) {
	const hostname = os.hostname();
	options.logger.debug(`API-Builder process is running on host: ${hostname}`);
	return hostname;
}

module.exports = {
	getIndexConfig,
	getIndicesForLogtype,
	getPayloadFilename,
	getHostname
};

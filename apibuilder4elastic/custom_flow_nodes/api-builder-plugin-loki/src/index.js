const LokiClient = require('./LokiClient');

var plugin = Plugin.create({
	id: 'api-builder-plugin-loki',
	name: 'Loki Plugin',
	description: 'Provides methods to query Grafana Loki for log data.'
});

function Plugin() {
	this.logger = null;
}

Plugin.create = function (options) {
	return new Plugin();
};

Plugin.prototype.init = function (logger) {
	this.logger = logger;
};

async function queryRange(params, options) {
	const { logql, start, end, limit, direction } = params;
	const { logger } = options;
	if (!logql) {
		throw new Error('Missing required parameter: logql');
	}
	const lokiUrl = process.env.LOKI_URL || 'http://loki:3100';
	const client = new LokiClient(lokiUrl, logger);
	return await client.queryRange(logql, start, end, limit || 1000, direction || 'backward');
}

async function queryInstant(params, options) {
	const { logql, time, limit } = params;
	const { logger } = options;
	if (!logql) {
		throw new Error('Missing required parameter: logql');
	}
	const lokiUrl = process.env.LOKI_URL || 'http://loki:3100';
	const client = new LokiClient(lokiUrl, logger);
	return await client.queryInstant(logql, time, limit || 1000);
}

module.exports = {
	queryRange,
	queryInstant
};

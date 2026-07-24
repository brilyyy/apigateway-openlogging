const axios = require('axios');

class LokiClient {
	constructor(baseUrl, logger) {
		this.baseUrl = baseUrl.replace(/\/+$/, '');
		this.logger = logger;
	}

	/**
	 * Query Loki with a LogQL expression over a time range.
	 * Returns parsed log entries as an array of objects.
	 */
	async queryRange(logql, start, end, limit = 1000, direction = 'backward') {
		const params = {
			query: logql,
			limit: limit,
			direction: direction
		};
		if (start) params.start = start;
		if (end) params.end = end;

		this.logger.info(`Loki queryRange: ${logql}`);
		this.logger.debug(`Loki params: start=${start}, end=${end}, limit=${limit}, direction=${direction}`);

		try {
			const response = await axios.get(`${this.baseUrl}/loki/api/v1/query_range`, {
				params,
				timeout: 30000
			});
			return this._parseResponse(response.data);
		} catch (err) {
			this.logger.error(`Loki queryRange error: ${err.message}`);
			if (err.response) {
				this.logger.error(`Loki response: ${JSON.stringify(err.response.data)}`);
			}
			throw new Error(`Loki query failed: ${err.message}`);
		}
	}

	/**
	 * Query Loki at a single point in time.
	 */
	async queryInstant(logql, time, limit = 1000) {
		const params = {
			query: logql,
			limit: limit
		};
		if (time) params.time = time;

		this.logger.info(`Loki queryInstant: ${logql}`);

		try {
			const response = await axios.get(`${this.baseUrl}/loki/api/v1/query`, {
				params,
				timeout: 30000
			});
			return this._parseResponse(response.data);
		} catch (err) {
			this.logger.error(`Loki queryInstant error: ${err.message}`);
			throw new Error(`Loki query failed: ${err.message}`);
		}
	}

	/**
	 * Parse Loki API response into a flat array of log entries.
	 * Loki returns: { status: "success", data: { resultType: "streams", result: [...] } }
	 * Each stream has { stream: {labels}, values: [[timestamp_ns, log_line], ...] }
	 */
	_parseResponse(data) {
		if (data.status !== 'success') {
			throw new Error(`Loki returned status: ${data.status}`);
		}

		const results = [];
		const streams = data.data?.result || [];

		for (const stream of streams) {
			const labels = stream.stream || {};
			for (const value of stream.values || []) {
				const timestampNs = value[0];
				const logLine = value[1];
				const entry = {
					timestamp: Math.floor(parseInt(timestampNs) / 1e6), // ns → ms
					timestampNs: timestampNs,
					labels: labels,
					line: logLine
				};
				// Try to parse JSON log lines
				try {
					const parsed = JSON.parse(logLine);
					entry.parsed = parsed;
					// Flatten key fields to top level for easy access
					Object.assign(entry, parsed);
				} catch {
					entry.parsed = null;
				}
				results.push(entry);
			}
		}

		// Sort by timestamp (newest first by default)
		results.sort((a, b) => b.timestamp - a.timestamp);
		return results;
	}
}

module.exports = LokiClient;

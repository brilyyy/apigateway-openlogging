module.exports = {
	pluginConfig: {
		'api-builder-plugin-loki': {
			loki: {
				url: process.env.LOKI_URL || 'http://loki:3100',
				username: process.env.LOKI_USERNAME || '',
				password: process.env.LOKI_PASSWORD || ''
			}
		}
	}
};

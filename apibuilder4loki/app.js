const APIBuilder = require('@axway/api-builder-runtime');

if(process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
	console.log(`OpenTelemetry tracing enabled. Using OTLP endpoint: ${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}`);
	const { NodeSDK } = require('@opentelemetry/sdk-node');
	const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-grpc');
	const sdk = new NodeSDK({
		serviceName: 'APIBuilder4Elastic',
		traceExporter: new OTLPTraceExporter()
	});
	sdk.start();
}

const server = new APIBuilder();

// lifecycle examples
server.on('starting', function () {
	server.logger.debug('server is starting!');
});

server.on('started', function () {
	server.logger.debug('server started!');
});

// start the server
server.start();

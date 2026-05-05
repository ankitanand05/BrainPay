"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const nestjs_pino_1 = require("nestjs-pino");
const app_module_1 = require("./app.module");
const config_service_1 = require("./config/config.service");
const http_exception_filter_1 = require("./common/filters/http-exception.filter");
const correlation_id_interceptor_1 = require("./common/interceptors/correlation-id.interceptor");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { bufferLogs: true });
    const configService = app.get(config_service_1.ConfigService);
    app.useLogger(app.get(nestjs_pino_1.Logger));
    app.enableCors({
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'],
        allowedHeaders: ['*'],
        exposedHeaders: ['x-correlation-id', 'x-request-id'],
        maxAge: 3600,
    });
    app.enableVersioning({ type: common_1.VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
    }));
    app.useGlobalFilters(new http_exception_filter_1.HttpExceptionFilter());
    app.useGlobalInterceptors(new correlation_id_interceptor_1.CorrelationIdInterceptor());
    const swaggerConfig = new swagger_1.DocumentBuilder()
        .setTitle('BrainPay Collection Service')
        .setDescription('Enterprise-grade payment collection API for BrainPay. Handles payment intent creation, gateway integration, webhook processing, and event publishing.')
        .setVersion('1.0')
        .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'api-key')
        .addTag('Payments', 'Payment lifecycle management')
        .addTag('Webhooks', 'Gateway webhook ingestion')
        .addTag('Health', 'Service health checks')
        .build();
    const document = swagger_1.SwaggerModule.createDocument(app, swaggerConfig);
    swagger_1.SwaggerModule.setup('api/docs', app, document, {
        swaggerOptions: { persistAuthorization: true },
    });
    const port = configService.get('PORT') ?? 3000;
    await app.listen(port, '0.0.0.0');
    const logger = app.get(nestjs_pino_1.Logger);
    logger.log(`BrainPay Collection Service running on port ${port}`, 'Bootstrap');
    logger.log(`Swagger docs: http://localhost:${port}/api/docs`, 'Bootstrap');
}
bootstrap().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
});
//# sourceMappingURL=main.js.map
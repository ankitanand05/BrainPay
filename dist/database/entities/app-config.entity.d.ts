export declare class AppConfigEntity {
    id: string;
    app_id: string;
    app_name: string;
    gateway_name: string;
    gateway_application_id: string;
    gateway_certificate_id: string;
    gateway_mode: string;
    gateway_config: Record<string, unknown>;
    is_active: boolean;
    webhook_url: string;
    created_at: Date;
    updated_at: Date;
}

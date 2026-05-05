-- Create brainpay user and database
CREATE USER brainpay WITH PASSWORD 'brainpay_secret';
CREATE DATABASE brainpay_db OWNER brainpay;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE brainpay_db TO brainpay;
\connect brainpay_db postgres
GRANT ALL PRIVILEGES ON SCHEMA public TO brainpay;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO brainpay;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO brainpay;
ALTER DEFAULT PRIVILEGES FOR USER brainpay IN SCHEMA public GRANT ALL ON TABLES TO brainpay;
ALTER DEFAULT PRIVILEGES FOR USER brainpay IN SCHEMA public GRANT ALL ON SEQUENCES TO brainpay;

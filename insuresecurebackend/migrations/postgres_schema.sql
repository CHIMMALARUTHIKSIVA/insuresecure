BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 20261216_0001

CREATE TABLE users (
    id VARCHAR(36) NOT NULL, 
    full_name VARCHAR(120) NOT NULL, 
    email VARCHAR(255) NOT NULL, 
    phone VARCHAR(20), 
    password_hash VARCHAR(255) NOT NULL, 
    role VARCHAR(20) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    last_login_at TIMESTAMP WITH TIME ZONE, 
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE INDEX ix_users_role ON users (role);

CREATE TABLE revoked_tokens (
    id VARCHAR(36) NOT NULL, 
    jti VARCHAR(64) NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    revoked_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_revoked_tokens_jti ON revoked_tokens (jti);

CREATE TABLE audit_logs (
    id VARCHAR(36) NOT NULL, 
    actor_user_id VARCHAR(36), 
    action VARCHAR(64) NOT NULL, 
    target_user_id VARCHAR(36), 
    details TEXT, 
    ip_address VARCHAR(45), 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_audit_logs_action ON audit_logs (action);

CREATE INDEX ix_audit_logs_actor_user_id ON audit_logs (actor_user_id);

CREATE INDEX ix_audit_logs_created_at ON audit_logs (created_at);

CREATE INDEX ix_audit_logs_target_user_id ON audit_logs (target_user_id);

INSERT INTO alembic_version (version_num) VALUES ('20261216_0001') RETURNING alembic_version.version_num;

COMMIT;


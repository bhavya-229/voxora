/*
  Warnings:

  - The `value` column on the `agent_variables` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "agent_m_agents" ADD COLUMN     "stt_model" VARCHAR(100),
ADD COLUMN     "transition_target" VARCHAR(100),
ADD COLUMN     "voice_lang" VARCHAR(50) NOT NULL DEFAULT 'en-US',
ADD COLUMN     "voice_model" VARCHAR(100),
ADD COLUMN     "voice_pitch" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "voice_rate" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ALTER COLUMN "model" SET DEFAULT 'llama-3.3-70b-versatile';

-- AlterTable
ALTER TABLE "agent_pools" ADD COLUMN     "description" TEXT;

-- AlterTable
ALTER TABLE "agent_variables" DROP COLUMN "value",
ADD COLUMN     "value" JSONB;

-- AlterTable
ALTER TABLE "agents" ADD COLUMN     "ai_confidence" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "ai_pipeline" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "stt_model" VARCHAR(100),
ADD COLUMN     "voice_lang" VARCHAR(50) NOT NULL DEFAULT 'en-US',
ADD COLUMN     "voice_model" VARCHAR(100),
ADD COLUMN     "voice_pitch" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "voice_rate" DOUBLE PRECISION NOT NULL DEFAULT 1.0;

-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "assigned_staff_id" UUID,
ADD COLUMN     "extracted_email" VARCHAR(255),
ADD COLUMN     "is_extracted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recording_duration" INTEGER,
ADD COLUMN     "recording_url" VARCHAR(512);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "billing_cycle" VARCHAR(50),
ADD COLUMN     "is_subscribed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "payment_id" VARCHAR(255),
ADD COLUMN     "plan_type" VARCHAR(50),
ADD COLUMN     "subscription_ends_at" TIMESTAMPTZ,
ADD COLUMN     "subscription_starts_at" TIMESTAMPTZ,
ADD COLUMN     "two_factor_secret" VARCHAR(255);

-- CreateTable
CREATE TABLE "agent_knowledge" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "size" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'Active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_knowledge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_prompt_templates" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(100) NOT NULL DEFAULT 'Custom',
    "post_processing_snippet_id" UUID,
    "prompt" TEXT NOT NULL,
    "model" VARCHAR(100) NOT NULL DEFAULT 'llama-3.3-70b-versatile',
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "max_tokens" INTEGER NOT NULL DEFAULT 200,
    "top_p" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "frequency_penalty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "presence_penalty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stop_sequence" TEXT,
    "tokens_used" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_prompt_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_intents" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "query" TEXT NOT NULL,
    "variations" JSONB NOT NULL DEFAULT '[]',
    "use_user_input" BOOLEAN NOT NULL DEFAULT false,
    "reply_type" VARCHAR(50) NOT NULL DEFAULT 'TEXT',
    "reply_text" TEXT,
    "reply_flow_name" VARCHAR(100),
    "reply_dialog" JSONB,
    "slots" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_intents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_intent_groups" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "intent_ids" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_intent_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_entities" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "rows" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_keys" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "provider" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL DEFAULT 'chat',
    "value" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "managed_models" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "provider" VARCHAR(100) NOT NULL,
    "model_id" VARCHAR(255) NOT NULL,
    "category" VARCHAR(50) NOT NULL DEFAULT 'chat',
    "api_key_id" UUID,
    "user_id" UUID NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "managed_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "livechat_staff" (
    "id" UUID NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "display_name" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "voice_model" VARCHAR(100),
    "stt_model" VARCHAR(100),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "livechat_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_pool_access" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "pool_id" UUID NOT NULL,

    CONSTRAINT "staff_pool_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personas" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "voiceId" VARCHAR(100) NOT NULL,
    "voiceSettings" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "personas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_templates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "channel" VARCHAR(50) NOT NULL,
    "target" VARCHAR(100) NOT NULL,
    "content" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "marketing_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_campaigns" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "template_name" VARCHAR(255) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'Draft',
    "sent" INTEGER NOT NULL DEFAULT 0,
    "user_id" UUID NOT NULL,
    "target_group" VARCHAR(100),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_contacts" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "email" VARCHAR(255),
    "status" VARCHAR(50) NOT NULL DEFAULT 'Synced',
    "group" VARCHAR(100),
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "marketing_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_campaign_logs" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "recipient" VARCHAR(255) NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_campaign_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agent_prompt_templates_agent_id_name_key" ON "agent_prompt_templates"("agent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "agent_intents_agent_id_name_key" ON "agent_intents"("agent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "agent_intent_groups_agent_id_name_key" ON "agent_intent_groups"("agent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "agent_entities_agent_id_name_key" ON "agent_entities"("agent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "livechat_staff_username_key" ON "livechat_staff"("username");

-- CreateIndex
CREATE UNIQUE INDEX "livechat_staff_email_key" ON "livechat_staff"("email");

-- CreateIndex
CREATE UNIQUE INDEX "staff_pool_access_staff_id_pool_id_key" ON "staff_pool_access"("staff_id", "pool_id");

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "livechat_staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_knowledge" ADD CONSTRAINT "agent_knowledge_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_prompt_templates" ADD CONSTRAINT "agent_prompt_templates_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_intents" ADD CONSTRAINT "agent_intents_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_intent_groups" ADD CONSTRAINT "agent_intent_groups_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_entities" ADD CONSTRAINT "agent_entities_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "managed_models" ADD CONSTRAINT "managed_models_api_key_id_fkey" FOREIGN KEY ("api_key_id") REFERENCES "api_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "managed_models" ADD CONSTRAINT "managed_models_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_pool_access" ADD CONSTRAINT "staff_pool_access_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "livechat_staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_pool_access" ADD CONSTRAINT "staff_pool_access_pool_id_fkey" FOREIGN KEY ("pool_id") REFERENCES "agent_pools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personas" ADD CONSTRAINT "personas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_templates" ADD CONSTRAINT "marketing_templates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_contacts" ADD CONSTRAINT "marketing_contacts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_campaign_logs" ADD CONSTRAINT "marketing_campaign_logs_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

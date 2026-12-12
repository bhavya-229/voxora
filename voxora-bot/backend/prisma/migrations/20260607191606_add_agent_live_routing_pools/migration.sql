-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "assigned_user_id" UUID,
ADD COLUMN     "current_pool_id" UUID,
ADD COLUMN     "status" VARCHAR(50) NOT NULL DEFAULT 'active_bot';

-- CreateTable
CREATE TABLE "agent_pools" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_pools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_snippets" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "testCases" JSONB DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_snippets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_m_agents" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "prompt" TEXT NOT NULL,
    "tools" JSONB NOT NULL DEFAULT '[]',
    "model" VARCHAR(100) NOT NULL DEFAULT 'gemini-1.5-flash',
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "max_tokens" INTEGER NOT NULL DEFAULT 200,
    "top_p" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "frequency_penalty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "presence_penalty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stop_sequence" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_m_agents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agent_pools_agent_id_name_key" ON "agent_pools"("agent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "agent_snippets_agent_id_name_key" ON "agent_snippets"("agent_id", "name");

-- AddForeignKey
ALTER TABLE "agent_pools" ADD CONSTRAINT "agent_pools_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_current_pool_id_fkey" FOREIGN KEY ("current_pool_id") REFERENCES "agent_pools"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_snippets" ADD CONSTRAINT "agent_snippets_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_m_agents" ADD CONSTRAINT "agent_m_agents_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

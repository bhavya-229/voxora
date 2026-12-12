class StructuredLogger {
    constructor(prefix = "SYSTEM") {
        this.prefix = prefix.toUpperCase();
    }

    formatMessage(level, message, meta = null) {
        const timestamp = new Date().toISOString();
        const metaStr = meta ? ` | META: ${JSON.stringify(meta)}` : "";
        return `[${timestamp}] [${level}] [${this.prefix}] ${message}${metaStr}`;
    }

    log(message, meta = null) {
        const formatted = this.formatMessage("INFO", message, meta);
        console.log(formatted);
    }

    info(message, meta = null) {
        this.log(message, meta);
    }

    warn(message, meta = null) {
        const formatted = this.formatMessage("WARNING", message, meta);
        console.warn(formatted);
    }

    error(message, err = null, meta = null) {
        const errMeta = err ? { ...meta, error: err.message, stack: err.stack } : meta;
        const formatted = this.formatMessage("ERROR", message, errMeta);
        console.error(formatted);
    }
}

module.exports = (prefix) => new StructuredLogger(prefix);

FROM andrius/asterisk:latest

# Copy pre-generated Asterisk configuration files into the default configuration path
COPY config/ /etc/asterisk/

# Expose SIP, ARI, and RTP ports
EXPOSE 5060/udp
EXPOSE 5060/tcp
EXPOSE 8088
EXPOSE 10000-10050/udp

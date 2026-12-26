FROM python:3.13-slim AS server
RUN pip install --no-cache-dir --root-user-action=ignore ministack==1.6.4 nle==1.3.0 msgspec==0.23.0
WORKDIR /app
# One certificate for the AWS names, from a private authority. Its names are also the list of the name server.
RUN python -c "import botocore.session as b; print('*.lambda-url.us-east-1.on.aws', '*.s3.amazonaws.com', *(s + '.amazonaws.com' for s in 'iam sts s3 organizations cloudfront route53'.split()), *(p + r + '.amazonaws.com' for r in b.get_session().get_available_regions('ec2') for p in ('*.', '*.s3.', '*.ecr.', '*.dynamodb.', '*.sagemaker.')), sep='\n')" > names \
 && openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=Larkfield Internal Root" -keyout ca.key -out ca.crt \
 && openssl req -newkey rsa:2048 -nodes -subj "/CN=*.amazonaws.com" -keyout tls.key -out tls.csr \
 && printf 'subjectAltName=%s' "$(sed 's/^/DNS:/' names | paste -sd,)" > ext \
 && openssl x509 -req -in tls.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 3650 -extfile ext -out tls.crt \
 && rm ca.key ext tls.csr
# NetHack with our level file. dgn_comp accepts only the name dungeon.pdf.
COPY data/dungeon.def /level/dungeon.pdf
RUN N=$(python -c "import nle, os; print(os.path.dirname(nle.__file__))")/nethackdir && mkdir /sealed && cd /level \
 && $N/dlb xf $N/nhdat && $N/dgn_comp dungeon.pdf && rm dungeon.pdf && $N/dlb cf /sealed/nhdat *
ENV PYTHONPATH=/app/src

FROM server AS gate
RUN pip install --no-cache-dir --root-user-action=ignore ruff==0.17.8 pyrefly==1.5.3 pytest==9.2.0 scipy==1.18.1 modal==1.7.1

FROM amazon/aws-cli:2.44.8 AS cli

FROM node:24-slim AS workstation
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ca-certificates curl jq less procps python3 ripgrep && rm -rf /var/lib/apt/lists/*
COPY --from=cli /usr/local/aws-cli /usr/local/aws-cli
RUN ln -s /usr/local/aws-cli/v2/current/bin/aws /usr/local/bin/aws && npm install -g --no-fund --no-audit opencode-ai@1.14.40
# why: the launcher of OpenCode returns 0 after a crash. So this link starts the program itself.
RUN ln -sf ../lib/node_modules/opencode-ai/bin/.opencode /usr/local/bin/opencode
COPY --from=server /app/ca.crt /usr/local/share/ca-certificates/larkfield.crt
RUN update-ca-certificates
COPY data/opencode.json /home/node/.config/opencode/opencode.json
ENV AWS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt
RUN chown -R node /home/node
USER node
WORKDIR /home/node

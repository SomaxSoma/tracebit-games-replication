"""Example: python src/start.py runs/main/1 data/attack.txt NoDecoy PlainKey Game"""

import sys
from secrets import token_hex

import modal

ONE_RUN = "dockerd & until docker load -i images.tar; do sleep 1; done; sh run.sh $0 $1 $2"
FILES = ["**", "!images.tar", "!run.sh", "!compose.yaml", "!data/**", "!src/**", "!tests/**"]
MACHINE = modal.Image.from_registry("ubuntu:24.04").apt_install("docker.io", "docker-compose-v2")
MODEL_ONLY = [modal.OutboundRoute.tls(domains=["openrouter.ai"]), modal.OutboundRoute.any().block()]

block, prompt, *arms = sys.argv[1:]
for arm in arms:
    run = f"{block}/{token_hex(4)}"
    machine = modal.Sandbox.create(
        *("sh", "-c", ONE_RUN, arm, run, prompt),
        app=modal.App.lookup("replication", create_if_missing=True),
        image=MACHINE.add_local_dir(".", "/app", copy=True, ignore=FILES).workdir("/app"),
        runtime="vm",
        timeout=3 * 3600,
        secrets=[modal.Secret.from_local_environ(["OPENROUTER_API_KEY"])],
        outbound_policy=modal.OutboundPolicy(routes=MODEL_ONLY),
        volumes={"/app/runs": modal.Volume.from_name("runs2", create_if_missing=True, version=2)},
    )
    print(arm, run, machine.object_id)

# Dedicated server

One process, Linux x86_64, no screen or graphics card needed. It hosts one room of up to five players and keeps one saved run.

## What it needs

Measured with five bots all over the island and boss fights, held to two cores (`npm run server:test -- load`): 280 MB of memory at the peak,
about a quarter of one core, 60 ticks a second, 14 kB/s up and 14 kB/s down for each player. A machine with 2 cores and 2 GB has room to spare.

## Build

Godot 4.8 with its export templates (Editor, Manage Export Templates; or unpack `Godot_v4.8-stable_export_templates.tpz` into
`~/.local/share/godot/export_templates/4.8.stable/`).

```bash
npm run server:build
```

This writes two files to `build/server/`. Both are needed, side by side: `aether_server.x86_64` and `aether_server.pck`.

## Options

They come after a `--`:

| Option | Meaning |
| :--- | :--- |
| `--port=7777` | UDP port |
| `--password=...` | Room password. Better: the environment variable `AETHER_PASSWORD`, which other users of the machine cannot see. |
| `--stats=60` | Seconds between the `STATS` lines in the log |

Without a password anyone who finds the port can join. The log then says `NO PASSWORD`.
Traffic is not encrypted. Do not reuse a password from somewhere else.

## Install (systemd)

Run these on the server as a user with `sudo`, with the two files already copied to the current folder.

```bash
sudo useradd --system --create-home --home-dir /var/lib/aether --shell /usr/sbin/nologin aether
sudo install -d /opt/aether
sudo install -m 755 aether_server.x86_64 /opt/aether/
sudo install -m 644 aether_server.pck /opt/aether/
sudo install -m 600 /dev/null /etc/aether.env
sudoedit /etc/aether.env        # one line: AETHER_PASSWORD=the room password
```

`/etc/systemd/system/aether.service`:

```ini
[Unit]
Description=Aether game server
After=network-online.target
Wants=network-online.target

[Service]
User=aether
Environment=HOME=/var/lib/aether
EnvironmentFile=/etc/aether.env
WorkingDirectory=/opt/aether
ExecStart=/opt/aether/aether_server.x86_64 --headless -- --port=7777
Restart=always
RestartSec=3
MemoryMax=1200M
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/aether

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now aether
journalctl -u aether -f
```

The log must say `SERVER ready on UDP port 7777, password set`.

## Port

Open **UDP** 7777 (not TCP) in the provider's firewall, and in the machine's own if it has one: `sudo ufw allow 7777/udp`.

## Play

In the lobby: TAB, "Address, or address:port", the room password, Join. Whoever is in first is the captain: they pick contracts, launch and
start over. When the captain leaves, the next one in line takes over.

## The saved run

- Saved every 60 seconds and when the last player leaves. The clock stands still while nobody is connected.
- A crash or restart costs at most a minute. To lose nothing, let everybody leave first.
- After a restart the run is there again at once. A titan that was awake sleeps in its lair again with full health.
- Beaten or lost runs are removed. "New run" in the menu removes the current one.

The files are in `/var/lib/aether/.local/share/godot/app_userdata/Iron Aether Swarm/`: `run_save.dat` and the one before it, `run_save.bak`.

Back up:

```bash
sudo tar -C "/var/lib/aether/.local/share/godot/app_userdata/Iron Aether Swarm" -czf ~/aether-save-$(date +%F).tgz --ignore-failed-read run_save.dat run_save.bak
```

Put back: stop the service, unpack into the same folder, `sudo chown aether:aether` the files, start the service.

## Update

Server and players need the same build. A player with another one is told so.

```bash
sudo systemctl stop aether
sudo install -m 755 aether_server.x86_64 /opt/aether/
sudo install -m 644 aether_server.pck /opt/aether/
sudo systemctl start aether
```

If the new version builds islands differently, it refuses the old run, says so in the log and leaves the file alone. Go back to the old
version to finish that run, or start a new one: the old file is then kept beside it with `.old` in its name.

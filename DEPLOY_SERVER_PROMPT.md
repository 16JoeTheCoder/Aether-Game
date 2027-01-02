# Paste this into the Tencent Lighthouse session

You are putting the Iron Aether Swarm game server on my Tencent Cloud Lighthouse instance. `SERVER.md` in this repository is the reference; read it first and follow it exactly.

**Ask me before you do any of these, and wait for my yes:** buying or resizing anything, changing the firewall, restarting or deleting anything that is already running there, replacing a server version that has a saved run. I sign in myself. Never ask me to paste a password or key into the chat.

1. **Look first.** Show me my Lighthouse instances: region, system, cores, memory, traffic package, running services, open ports. It needs 64-bit Linux with glibc, about 330 MB of free memory with four players (the service is capped at 1200 MB), a third of one core, and about 16 kB/s out for each player. If nothing fits, tell me what is missing and stop.
2. **Files.** The dedicated Linux server must be rebuilt from the final branch with `npm run server:build` — do this after the branch is merged and Josef has signed off on the playtest, so the server matches the players' build. On my own machine, in the repository on that branch:
   `npm run server:build`
   This makes `build/server/aether_server.x86_64` and `build/server/aether_server.pck`. Copy both to the instance and compare the sha256 sums on both ends.
3. **Install** with the systemd service from `SERVER.md`, section "Install": user `aether`, folder `/opt/aether`, `/etc/aether.env` with mode 600. I type the room password into that file myself with `sudoedit`.
4. **Port.** With my yes, open UDP 7777 (not TCP) in the Lighthouse firewall, and in `ufw` if it is active. Nothing else.
5. **Check.** `systemctl status aether`, and `journalctl -u aether` must say `SERVER ready on UDP port 7777, password set`. Then I join from the game: on the title screen choose **WALK VILLAGE / CO-OP**, press **Esc** to open the village menu, type the server address into **Address, or address:port** and the room password into **Room password**, and press **Join** (the hosting side uses **Host** with the same password). Confirm that you see me in the log, that memory stays below 500 MB, and that after I leave the run is saved and its clock stands still.
6. **Restart test.** After I have left, restart the service. The log must say the run was restored. I join again (same title-screen -> **WALK VILLAGE / CO-OP** -> **Esc** -> **Join** path) and check that my hero is still there.
7. **Backup.** Show me the backup command from `SERVER.md` and offer a daily timer that keeps seven copies. Set it up only if I say yes.
8. **Report** in a few lines: address and port, versions and sums, what you changed, how to update, how to undo it.

Server and players need the same build. On an update: ask everybody to leave, stop the service, back up the save, rebuild with `npm run server:build` from the final branch, replace both files, start it.

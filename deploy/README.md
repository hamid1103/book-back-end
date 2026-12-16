# Deploy files

Production setup for the Droplet. See `docs/CI-CD.md` §5 in the project for the full explanation.

MongoDB is **not** part of this stack by default (RAM): create a hosted MongoDB (e.g. Atlas), allow the Droplet's IP, and put its connection string in `MONGOSTRING` in `.env`.

First time, on the Droplet as the `deploy` user:

```bash
cd /opt/bookie                     # contains docker-compose.yml, Caddyfile and .env from this folder
docker login ghcr.io               # only needed if the ghcr.io packages are private
docker compose up -d
docker compose run --rm backend npx sequelize-cli db:migrate
```

After that, merging to `main` in either repo deploys that service automatically.

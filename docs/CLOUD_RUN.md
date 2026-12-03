# Cloud Run deployment

The HTTP application and the BullMQ consumer must run as separate Cloud Run resources from the same image:

- `ai-seo-assistant`: Cloud Run service, command `npm run start:cloudrun:web`
- `ai-seo-assistant-worker`: Cloud Run worker pool, command `npm run start:cloudrun:worker`

The worker pool is a continuous pull consumer and does not expose an HTTP endpoint. Start with one instance because Redis already enforces one active job per shop.

## Safe rollout order

1. Back up the production PostgreSQL database (currently Neon).
2. For the existing database, perform the one-time baseline step in `DATABASE_MIGRATIONS.md`.
3. Build and push one immutable image tag.
4. Run `npm run preflight` against the production configuration without printing secret values.
5. Run a Cloud Run Job from that image with `npm run migrate:cloudrun` and require a successful exit.
6. Deploy or update the worker pool with that image.
7. Confirm the worker log contains `SEO Worker started`.
8. Deploy the HTTP service with the same image.
9. Verify `/health` returns HTTP 200 and `/ready` returns HTTP 200.
10. Run a small generation, publish, and rollback smoke test.

Example commands (replace the placeholders):

```sh
gcloud run jobs deploy ai-seo-assistant-migrate \
  --project PROJECT_ID \
  --region europe-west1 \
  --image IMAGE_URL \
  --command npm \
  --args run,migrate:cloudrun \
  --set-secrets DATABASE_URL=DATABASE_URL:latest

gcloud run jobs execute ai-seo-assistant-migrate \
  --project PROJECT_ID \
  --region europe-west1 \
  --wait

gcloud run worker-pools deploy ai-seo-assistant-worker \
  --project PROJECT_ID \
  --region europe-west1 \
  --image IMAGE_URL \
  --instances 1 \
  --command npm \
  --args run,start:cloudrun:worker

gcloud run deploy ai-seo-assistant \
  --project PROJECT_ID \
  --region europe-west1 \
  --image IMAGE_URL \
  --command npm \
  --args run,start:cloudrun:web \
  --min-instances 1 \
  --startup-probe httpGet.path=/health,initialDelaySeconds=0,timeoutSeconds=3,periodSeconds=5,failureThreshold=12 \
  --liveness-probe httpGet.path=/health,initialDelaySeconds=10,timeoutSeconds=3,periodSeconds=30,failureThreshold=3
```

Give both resources the same application configuration and secret references (`DATABASE_URL`, `REDIS_URL`, Shopify credentials, OpenAI credentials and Sentry settings). Do not copy plaintext secrets into this repository or deployment scripts.

After rollout, alert on worker restarts, Redis connection failures, queue age, failed jobs and jobs whose heartbeat is stale.

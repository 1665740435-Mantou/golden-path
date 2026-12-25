# Security

## Local use

Keep the server on loopback. Anyone with access to the local data directory can read planner records, results and summaries. Choose a private GP_DATA_DIR and use a separate scratch directory for experiments. Back up state.json before manual recovery. Treat lock files as active while another instance may be writing.

For a synchronization problem, describe the order of actions, the Beijing calendar dates and the observed status. Reproduce with dummy tasks. Exclude state files, queues, backups, review text and credentials.

## Reporting

Use the repository's private vulnerability reporting option if available, or an established private channel with the maintainer. If neither is available, request a private contact without disclosing details. Keep sensitive reports out of public issues and pull requests. Include the commit ID, platform, runtime versions, impact and a minimal reproduction.

The current main branch is the review target. No backport schedule or response-time commitment is published.

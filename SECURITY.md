# Security

## Reporting a problem

Please report security issues privately through GitHub: **Security → Report a vulnerability** on this repository. Do not open a public issue.

## API keys

The only secret this project uses is the ElevenLabs API key. It lives in `.env`, which is git-ignored. `video.py` never prints it.
If a key is ever committed, revoke it in the ElevenLabs dashboard straight away: removing the file does not remove it from git history.

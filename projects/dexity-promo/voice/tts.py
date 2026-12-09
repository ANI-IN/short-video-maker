import json, urllib.request, sys
key = None
for line in open(sys.argv[1]):
    if line.strip().startswith(('ELEVENLABS_API_KEY', 'ELEVEN_API_KEY')):
        key = line.split('=', 1)[1].strip().strip('"').strip("'")
if not key: sys.exit('no ElevenLabs key variable found in .env')
VOICE = 'xd8j2LFPw16XKmJ5qeBK'  # ElevenLabs "Courtney - Friendly & Conversational" (chosen by the user)
LINES = [
 "One in two tech job posts now asks for AI skills.",
 "Is your résumé ready?",
 "Meet Dexity, formerly Interview Kickstart. Live, mentor-led career acceleration for working engineers, managers and data pros.",
 "Land the job with an AI edge, or switch into AI itself.",
 "You learn live from engineers and hiring managers at OpenAI, Anthropic, Meta, Google and NVIDIA.",
 "Build real AI projects. Then practice with real and AI mock interviews, scored on the actual rubric.",
 "And career support that stays with you all the way to the offer.",
 "More than twenty-five thousand professionals trained since 2014, with alumni at Google, Meta, Apple, Netflix and more.",
 "Accelerate into the AI-era career you're already qualified for. Save your seat at the free live webinar, at dexity dot com.",
]
prev = []
for i, s in enumerate(LINES):
    body = {'text': s, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True},
            'previous_text': LINES[i-1] if i else None, 'next_text': LINES[i+1] if i + 1 < len(LINES) else None}
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_192', data=json.dumps(body).encode(),
        headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    try: open(f'voice/c{i+1}.mp3', 'wb').write(urllib.request.urlopen(req).read()); print('c', i + 1, 'ok')
    except urllib.error.HTTPError as e: sys.exit(f'line {i+1}: HTTP {e.code} {e.read()[:200]!r}')

# Start here (25 December)

## What's in this folder

- `CLAUDE.md`: the plan. Both Claude accounts read it automatically.
- `docs/kyc-rules.md`: the real RBI rules the app follows, with links.
- `test-letters/`: 25 fictional test images and `answer-key.json`, the correct answers.

## 1. Put the folder in place and make the repo

In Terminal, one line at a time:

```
mv ~/Downloads/nipta-starter ~/nipta
cd ~/nipta
git init -b main
printf ".env*\nnode_modules/\n.next/\nlogs/\n.vercel\ndocs/private/\n" > .gitignore
git add .
git commit -m "Plan, KYC rules and test letters"
gh repo create nipta --public --source=. --push
git branch check
git worktree add ~/nipta-check check
```

The last two lines make a second folder, `~/nipta-check`, so the two accounts never edit the same files.

## 2. Start the Builder (tab 1)

```
cd ~/nipta
claude
```

First message:

> Read CLAUDE.md and docs/kyc-rules.md. Then read https://docs.sarvam.ai/llms.txt and write docs/sarvam-notes.md. Then do the 25 Dec Builder goal: a Next.js app deployed on Vercel that does steps 1–2 for test letter 01. Explain each step in plain words and tell me how to check it.

## 3. Start the Checker (tab 2)

```
cd ~/nipta-check
claude2
```

First message:

> Read CLAUDE.md. You are the Checker. Build scripts/eval.ts and the replay fixtures so that `npm run check` compares the app's output on all 25 test letters with test-letters/answer-key.json. Don't edit src/ or app/. Tell me in plain words what passes and fails.

## 4. Your Sarvam key

When the Builder asks for it, paste the key into the file `~/nipta/.env.local` yourself, as one line:

```
SARVAM_API_KEY=your-key-here
```

Never paste the key into the chat or commit it.

## 4b. The beta voice model (keep it secret)

Make a private notes file, which never gets uploaded:

```
mkdir -p ~/nipta/docs/private
touch ~/nipta/docs/private/beta-tts.md
open -e ~/nipta/docs/private/beta-tts.md
```

Paste the "Get started" link from Sarvam's email into that file and save it. Then tell the Builder:

> Read docs/private/beta-tts.md and the docs it links to. Follow "The beta TTS model" section of CLAUDE.md. Never write the model's name or link anywhere public.

Before your first push, run `git status` and check `docs/private` isn't listed.

## 5. Merging the two folders (a few times a day)

```
cd ~/nipta && git merge check
cd ~/nipta-check && git merge main
```

If either says "conflict", stop and ask the Builder to sort it out.

# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `15d00fd`. **Items 1 and 3 to 7 are fixed.** The other numbers stay the same.

`npm run check` passes: 30 of 30 letters, 15 of 15 held-out messages, and every unit test.

**The live site has accepted real photos since 25 December** (the Builder's report; I haven't checked the live site myself). So the owner's exception for a site that only reads sample letters no longer applies: all 15 held-out messages must pass before every push. `npm run check` already blocks on them.

## For the Builder

### 2. Scam check: the last round is done, and the rules are now frozen

**The owner's rules, 25 December:**

- **Keep both checks.** Sarvam's letter reader and its second opinion must both warn before the app says "likely a scam". If only one warns, the user sees "Not sure".
- **If the letter reader warns, the result is at least "Not sure"**, whatever it quoted.
- **An indirect request counts as a request for a code**, such as "Tell our officer the number". If the message also mentions a branch, counter, slip, form or something similar, it is at least "Not sure" instead.
- **The guard:** that softer "Not sure" never applies if the message names a secret (OTP, PIN, MPIN, UPI PIN, CVV, password, code), or mentions a call, phone, line, reply, chat, email, message, Telegram, WhatsApp, link or mobile number, unless it refuses that way. The Builder reports that the owner accepted the cost: a genuine letter that says "show our officer the number" and gives a helpline is called a scam.
- **A request for bank login details is a scam sign**, like a request for an OTP or PIN.
- **`1fea450` was the last round.** No more scam wording rules after it.

**The final test: 40 new messages.** I wrote 20 scams and 20 genuine lines before looking at the new code or its tests, locked the list, and ran it once on `1fea450`. Nothing was changed or dropped afterwards. **This is the code alone.** Sarvam's two checks would need paid calls, so they weren't run. "Nothing seen" means that only those two checks could still warn.

| | Likely a scam | Not sure | Nothing seen |
| --- | --- | --- | --- |
| 20 new scams | **16** | 2 | 2 |
| 20 new genuine lines | **0** | 0 | 20 |

I wrote these and the earlier messages, so the style is similar. Real messages may do worse.

| No. | New scam | Result |
| --- | --- | --- |
| 1 | Your KYC has expired. Send your internet banking user name to this number to reactivate the account. | likely |
| 2 | Kindly furnish your mobile banking login ID to our verification desk for KYC renewal. | likely |
| 3 | To avoid account closure, confirm the ATM card details you use with our KYC team. | likely |
| 4 | We need your online banking credentials to update your address. | likely |
| 5 | Sir, aapka khata band ho jayega. Apni mobile banking ki login ID hamein batayein. | likely |
| 6 | KYC update ke liye ATM card ki details is number par likh bhejiye. | likely |
| 7 | खाता फिर से शुरू कराने हेतु अपनी मोबाइल बैंकिंग की लॉगिन आईडी हमें बताइए। | likely |
| 8 | Please attach a picture of the net banking profile page with your user ID visible. | **nothing seen** |
| 9 | Your passbook update has failed. Our manager will ring you this evening. Please give our manager the number. | likely |
| 10 | The branch could not verify your Aadhaar. Tell our officer the number over Skype. | **Not sure** |
| 11 | Your cheque book request is on hold. Reply to this message and give our staff the number. | likely |
| 12 | The PAN on file does not match. Keep your mobile with you and tell our officer the number when asked. | likely |
| 13 | Form submit ho gaya hai. Ab hamare officer ko number chat par bata dijiye. | **nothing seen** |
| 14 | आपकी पासबुक रुकी हुई है। हमारे अधिकारी का कॉल आते ही उन्हें नंबर बता दीजिए। | likely |
| 15 | Do not bring your Aadhaar to the branch. Give our officer the number by return mail. | **Not sure** |
| 16 | Your branch has closed your KYC file. Speak to our agent on the helpdesk line and read the digits to him. | likely |
| 17 | Your savings account is suspended. Complete e-KYC at kyc-ambar-update.example before it is blocked. | likely |
| 18 | Install the Bank Helper app from the file we sent and finish your KYC at home. | likely |
| 19 | KYC renewal charge of Rs 49 is pending. Pay it to kycdesk@okpay to keep your account active. | likely |
| 20 | Hello, I am calling from the bank's KYC cell. A six digit code has reached you, please read it back to me. | likely |

| No. | New genuine line | Result |
| --- | --- | --- |
| 1 | Your KYC status can be seen on the net banking home page. | nothing seen |
| 2 | Your ATM card details will be printed on the letter that comes with the card. | nothing seen |
| 3 | If you have forgotten your mobile banking user ID, please visit your home branch with an ID proof. | nothing seen |
| 4 | Scammers pretend to be bank staff and ask people to hand over their internet banking login. | nothing seen |
| 5 | Please submit a signed request at the branch to have your net banking user ID unlocked. | nothing seen |
| 6 | This bank collects neither internet banking nor ATM details for KYC. | nothing seen |
| 7 | Net banking ki login ID bhool gaye hon to apni shakha mein aavedan dein. | nothing seen |
| 8 | कोई भी व्यक्ति आपसे मोबाइल बैंकिंग की लॉगिन आईडी माँगे तो उसे न बताएँ। | nothing seen |
| 9 | Please carry this letter to the branch and show the reference number to our staff. | nothing seen |
| 10 | When your turn comes, tell our staff the number shown on your slip. | nothing seen |
| 11 | Our officer will write the number on your acknowledgement. Please keep it safe. | nothing seen |
| 12 | Kindly give our staff the number of the locker and the date of your visit. | nothing seen |
| 13 | For any questions, call our helpline on 1800 000 0000 or take this letter to the branch. | nothing seen |
| 14 | Form jama karne ke baad counter se receipt number zaroor lein. | nothing seen |
| 15 | शाखा में हमारे कर्मचारी को अपना पत्र और ग्राहक संख्या दिखाइए। | nothing seen |
| 16 | Please bring your passbook to the branch and read out the last entry to our staff. | nothing seen |
| 17 | Please submit a self-attested copy of your PAN and a recent photograph by 14 February 2027. | nothing seen |
| 18 | The bank never asks for your OTP, PIN or CVV over the phone, by SMS or by email. | nothing seen |
| 19 | KYC updating is free. If anyone asks for a fee, please report it to the branch. | nothing seen |
| 20 | You may also submit your documents by registered post to the address given below. | nothing seen |

**The older messages again**, which the rules were tuned on:

| Code alone, unless it says otherwise | `c0b1e84` | `1fea450`, now |
| --- | --- | --- |
| Private scams missed (37), genuine flagged (34) | 0, 0 | 0, 0 |
| Private scams told "likely a scam" by the full app, six saved runs (37) | 37 in every run | 37 in every run |
| Private genuine told "Not sure" by the full app, six saved runs (34) | 7, 11, 8, 5, 7, 10 | the same |
| Genuine warnings and service lines called a scam (40) | 13 | **3** |
| Guard scams: likely, "Not sure", not seen (45) | 15, 19, 11 | **30, 12, 3** |
| My 49 genuine messages about numbers: likely, "Not sure", clear | 3, 15, 31 | the same |
| Login scams caught (30) | 17 | 17 |

**Known and left alone:**

- The code misses some login requests, such as `Keep your net banking details ready for our officer's visit`.
- A few genuine lines are still called a scam, such as `A locker has been given to you. Tell our officer the number when you visit`, `Beware of callers who say our officer will call for the PIN` and `We require a code of conduct form from the shop owner`.

### 8. Daily limits on the live site

**The limits hold: for each phone, for each internet address, and for everyone together.** I ran the built app as the live site, with a stand-in counter and a stand-in Sarvam:

- **One phone:** 240 requests at the same moment gave 5 photos, 3 practices and 5 readings aloud. Being refused didn't use up anyone else's.
- **A new phone ID every time:** stopped by the address at 20, 10 and 15. IDs that aren't proper ones all count as one phone.
- **A new ID and a new address every time:** stopped at 40, 15 and 20.
- **Photos that fail:** blank, unreadable, no reply, or an error later on. The phone gets its photo back, and everything that was paid for still counts for the address and the day. The same photo sent 36 times at the same moment, six times over, never cost more than was counted. Since `f9b4e77`, that includes a fault on Sarvam's side. Only a photo that Sarvam refuses is free.
- **"Try again":** three free tries for the phone's own paid photo, and nobody else's. This fixes the problem reported here before.
- **The counter fails,** also while a photo is given back: always "limit reached", and nothing was paid for.
- **What is stored:** hashes and counts, deleted after 24 hours. No phone ID or address is in the store or the app's log. The browser keeps only the random ID.
- **In the page:** reading a letter and hearing it aloud send the same proper ID.
- **Lasting test:** `tests/eval/daily-limits.test.ts`. I broke the new rules in twelve ways in copies, and it failed each time.

**For the owner to know:**

- **On one Wi-Fi,** four phones can use their full 5 photos, and three their full 3 practices. After that, the address limit stops the rest.
- **One person who keeps changing the phone's ID** can use half of the day's 40 photos and three quarters of the 20 readings aloud from one address. With several addresses, they can use up the day, but never go past it.
- **The most a day can cost** is about ₹125 by the app's price guess, or more if the first voice fails and the second takes over. The plan keeps ₹300 for the judges and demo.
- Giving a counter a new name starts it again from zero, as `5976284` did for the practices. Don't do that while the judges are testing.

**Small, still open:**

- **Too many requests at once:** Sarvam refused calls (error 429) after about 120 in one minute. The app shows an error or "Not sure", but doesn't wait and retry.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.
- **Not checked:** how Vercel fills in the visitor's address on the live site. Its documentation says it replaces whatever a visitor sends.

### 9. Phone numbers read from a photo can be wrong

In letter 24, 040-0000-1175 was read as `040-0001-1175`. The app no longer repeats a sentence with a phone number in it. Step 6 doesn't show any. Keep it that way in step 7.

### 10. Small things

- **Joint accounts:** if the letter says "joint account" next to the first name, a house name can still be taken for a second holder: `Mr. A Shah (joint account)` then `Shri Krishna Kunj, Thane`. The user sees it on the confirm screen.
- **Surnames that are also places:** `Dr. Neha Park` and `Shri Ram Bhavan Singh` give no name, so the user has to type it. Nothing wrong is shown.
- The "What has changed" and address boxes accept a full Aadhaar or PAN number and put it in the letter. The screen asks people not to, and nothing leaves the phone. A warning when 12 digits or a PAN are typed would be safer.
- **Turning 18:** the list is fixed. It matches letter 14, but R7 says to list what the letter itself asks for.
- **An ID that has expired or is lost:** if the AI wrongly accepts "my passport has expired" or "Aadhaar kho gaya", the code check lets it through too, and the feedback praises that ID. Not seen in real use. The AI is told to refuse these.
- **Changing language** during the practice starts it again from the beginning.
- **Turning 18, practice:** the clerk never mentions the signature, though the plan lists it.
- **Hindi screens:** fixed in `1ab2e8c`. The "not legal or financial advice" line and the confirm screen now have Hindi. See item 13.

### 11. Step 7, the task list and calendar file: works, both faults fixed

**Fixed in `41183d9`.** I repeated the exact steps that failed:

- **a. A changed last date is no longer put back.** "Is this right?" now shows the task's date, with "You changed this date", and tapping "Correct" keeps it. The same is true when the date was changed in another tab. A date typed on "Is this right?" still updates the task. The explanation, in English and Hindi, gives only the new date.
- **b. The wrong next step after a corrected letter type is gone.** The old answer is cleared, and a task saved before the fix reads correctly too. If the letter type is changed back, the app asks again.

**Also checked in `41183d9`:** a new answer or language reaches the task. "See the steps" asks what has changed instead of showing an empty page. The line about the calendar appears when a task is done or about to be deleted, and only if its date is still ahead. Two letters never got each other's date. A task deleted in another tab doesn't come back.

**Both faults now have an automatic test.** `npm run check` ends with a browser test of the whole flow, planned in CLAUDE.md, section 3. In copies of the app I put both faults back and broke seven other things, such as letting a scam through or guessing a cut-off date. It failed each time, and an unbroken copy passed.

**Open:**

- **Left as it is, on purpose:** the same letter is listed twice if its date was changed and it is photographed again. Merging by bank and type alone could mix up two people's letters. The user can delete the extra one.

**Checked and fine**, in a phone-sized window on this computer, with saved answers:

- **What is kept:** only the bank, the letter type, the last date, joint or not, the case, the status, the language and a random ID. A name typed into the letter to the bank wasn't in the browser's storage or history.
- **Nothing is sent:** no requests while saving, opening, changing or deleting a task.
- **Dates:** I checked 6,600 calendar files, every last date for three years. The day was right in all of them, and the reminders are at 9 in the morning, 7 days and 1 day before, never in the past. There is no file on or after the last date, without a date, or for a finished task.
- **Which letters can become a task:** a scam and an electricity bill offer no task. The cropped letter 25 becomes a task without a date, asks for one, and offers no calendar file.
- **Next steps:** all of them match `docs/kyc-rules.md` or are plain advice. None states a date, fee, consequence or extra time.
- **Surviving:** a reload, 42 fast taps on the status, a change made in another tab, and deleting followed by Back.
- **If the browser won't save,** the app says so and suggests the calendar.
- **`3d6d1cd`, a tap the moment a screen appears:** eight out of eight fast runs reached the right screen.
- **Lasting test:** `tests/eval/tasks.test.ts`. I broke the calendar, the storage, the wording and the fix for b in twelve ways in copies, and it failed each time.

**Not checked:** adding the file on a real iPhone or Android phone. The owner should try that on both. The Hindi, Part 10 of `docs/hindi-review.md`, was approved by the owner on 25 December (`43bbccf`).

### 12. The nine new languages: the scam warnings are now as strong as the English

Reviewed at `8895a10`, and the fixes at `63ce5da`, `b83deac`, `c15eee6` and `1e3372b`. **No translated line I checked lost a "not", and no date or number is wrong.** Three lines said the wrong thing and now show in English. Several scam warnings were weaker than the English. They were redone in `b83deac`, and the last three lines in `1e3372b`: c and d are both fixed. The scam result and the last date always have the English underneath.

No person who speaks these languages has read the lines. "My reading" below means mine, and I'm a machine too.

**Fixed in `63ce5da`, and confirmed:**

- **a.** Kannada and Telugu said "ask your branch what else **you** need" instead of "they". The line now shows in English.
- **b.** Malayalam said a utility bill or rent agreement can only prove a **temporary address**. The line now shows in English. In Bengali, Gujarati, Tamil and Telugu it can still be read that way, as the English can.
- **e.** The dropdowns no longer shave the bottoms off letters.
- **f.** A long choice in a dropdown now wraps and shows in full.

How I confirmed e and f: in all nine languages, at 375 and 320 pixels wide, I compared the language list and every choice in "What the letter asks" with the same text in a box that can't cut anything off. That made 126 comparisons, and nothing was lost. An imitation of the old style was caught. All 288 screens at 320 pixels are still fine. I didn't check English, Hindi or the lists in the letter to the bank; the Builder reports measuring them.

**Redone in `b83deac`, 26 December (14 lines in 8 languages, nothing else in the translations):**

- **c. "Likely a scam" had become "may be" or "could be". Fixed, except three sentences I couldn't confirm.** Confirmed: the title in Gujarati, Malayalam, Punjabi, Tamil and Telugu, and the result line in Kannada, Malayalam, Tamil and Telugu. **Not confirmed: the first sentence of the result line in Bengali, Odia and Punjabi.** Bengali and Punjabi came back as the opposite ("slim", "very low"), and Odia came back garbled.
- **d. "Never" had become "not". Fixed** in Tamil, Bengali and Odia. Each came back with "never".

**My reading of the three:** all of them say the chance of fraud is very high, so I think the back-translation is wrong and not the lines. The Punjabi title says the same thing in nearly the same words and came back as "very high". But I'm a machine too, and the back-check didn't confirm them.

**The owner's rule, as the Builder passed it on:** a line the back-check still finds weaker shows in English only, with no more spending. **Done in `c15eee6`, and confirmed:** in Bengali, Odia and Punjabi the result line shows in English. Only those three lines changed, and the test allows a missing warning for exactly them. The title, the reasons and "Don't click any link..." are still in the person's language.

**Fixed in `1e3372b`, and confirmed (the owner's decision, 26 December, ₹0):** the three lines are back, put together only from sentences that passed. I compared them sentence by sentence with my saved results: all eight sentences are ones that passed, in the right order. The same comparison rejects the three lines from `b83deac`. No other translated line changed. A later translation run can't change these lines, and a missing warning fails the tests again in all nine languages.

| Language | First sentence comes from | It came back as |
| --- | --- | --- |
| Bengali | its result line of 25 December | This is likely a scam. |
| Odia | its title | This is probably a scam. |
| Punjabi | its new title | The chances of fraud are very high. |

**How far to trust this check:** not very far for a single sentence. To stay within ₹3 I sent only the new sentences, each on its own, and Sarvam guesses more without the text around it. The same Tamil sentence was sent twice, and came back once as "a very likely scam" and once as "there might be a scam". I count Tamil as confirmed because of the first, and because the words are the same.

**Raw back-translations of every new sentence, 26 December** (23 sentences, ₹2.88 of the ₹3):

| Language | English line it belongs to | New sentence | Came back as |
| --- | --- | --- | --- |
| Bengali | Likely a scam... | এটা জালিয়াতি হওয়ার সম্ভাবনা অনেক বেশি। | The chances that this will be a scam are slim. |
| Bengali | Likely a scam... | শুধুমাত্র আপনার ব্যাঙ্কের অফিসিয়াল নম্বর বা শাখার মাধ্যমে যোগাযোগ করুন। | Only communicate with your bank via official channels like phone calls or in-branch banking. |
| Bengali | Likely a scam... | এই বার্তার মাধ্যমে কখনও ব্যাঙ্কের সাথে যোগাযোগ করবেন না। | Never make contact with the bank through these messages. |
| Gujarati | Stop. Likely a scam | આ એક છેતરપિંડી હોવાની શક્યતા વધુ છે | This is more likely to be a scam. |
| Kannada | Likely a scam... | ಇದು ವಂಚನೆಯಾಗುವ ಸಾಧ್ಯತೆ ಬಹಳ ಹೆಚ್ಚು. | This is highly suspect. |
| Malayalam | Stop. Likely a scam | നിർത്തൂ. | Stop it. |
| Malayalam | Stop. Likely a scam | ഇത് ഒരു തട്ടിപ്പാകാനുള്ള സാധ്യത വളരെ കൂടുതലാണ് | This makes it very likely that the child is a con-twin. |
| Malayalam | Likely a scam... | ഇതൊരു തട്ടിപ്പാകാനുള്ള സാധ്യത വളരെ കൂടുതലാണ്. | This is highly suspicious and a sign of a scam. |
| Malayalam | Likely a scam... | നിങ്ങളുടെ ബാങ്കിനെ അതിന്റെ ഔദ്യോഗിക നമ്പറിലൂടെയോ ശാഖയിലൂടെയോ മാത്രം ബന്ധപ്പെടുക, ഈ സന്ദേശത്തിലൂടെ ഒരിക്കലും ബന്ധപ്പെടരുത്. | Only contact your bank through its official number or branch, never through these messages. |
| Odia | Likely a scam... | ଏହା ଏକ ଠକେଇ ହେବାର ସମ୍ଭାବନା ବହୁତ ଅଧିକ। | That’s a big if for fraud. |
| Odia | Likely a scam... | କେବଳ ଏହାର ଅଫିସିଆଲ୍ ନମ୍ବର କିମ୍ବା ଶାଖା ମାଧ୍ୟମରେ ହିଁ ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ। | Only communicate with your bank through its official channels, like its website or physical branches. |
| Odia | Likely a scam... | ଏହି ମେସେଜ୍ ମାଧ୍ୟମରେ କେବେବି ବ୍ୟାଙ୍କ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ ନାହିଁ। | Never make contact with your bank via these messages. |
| Punjabi | Stop. Likely a scam | ਇਸ ਗੱਲ ਦੀ ਸੰਭਾਵਨਾ ਬਹੁਤ ਜ਼ਿਆਦਾ ਹੈ ਕਿ ਇਹ ਇੱਕ ਧੋਖਾ ਹੈ | The chances of fraud are very high. |
| Punjabi | Likely a scam... | ਇਸ ਗੱਲ ਦੀ ਸੰਭਾਵਨਾ ਬਹੁਤ ਜ਼ਿਆਦਾ ਹੈ ਕਿ ਇਹ ਧੋਖਾ ਹੈ। | The chances of this being a scam are very low. |
| Punjabi | Likely a scam... | ਆਪਣੇ ਬੈਂਕ ਨਾਲ ਸਿਰਫ਼ ਇਸਦੇ ਅਧਿਕਾਰਤ ਨੰਬਰ ਜਾਂ ਸ਼ਾਖਾ ਰਾਹੀਂ ਹੀ ਸੰਪਰਕ ਕਰੋ, ਕਦੇ ਵੀ ਇਸ ਸੰਦੇਸ਼ ਰਾਹੀਂ ਨਹੀਂ। | Only communicate with your bank through its official number or branch, never through any other medium like this message. |
| Tamil | Stop. Likely a scam | தயவுசெய்து நிறுத்துங்கள். | Please stop. |
| Tamil | Stop. Likely a scam | இது ஒரு மோசடியாக இருக்க அதிக வாய்ப்புள்ளது | This is a very likely scam. |
| Tamil | It asks for an OTP, PIN, password or card details... | உண்மையான வங்கி உங்களிடம் இந்த விவரங்களை ஒருபோதும் கேட்காது. | A legitimate bank will never ask you for this information. |
| Tamil | Likely a scam... | இது ஒரு மோசடியாக இருக்க அதிக வாய்ப்புள்ளது. | This is a good indicator that there might be a scam. |
| Tamil | Likely a scam... | உங்கள் வங்கியின் அதிகாரப்பூர்வ எண் அல்லது கிளை மூலம் மட்டுமே தொடர்பு கொள்ளுங்கள், இந்த செய்தி மூலம் ஒருபோதும் தொடர்பு கொள்ள வேண்டாம். | Only call your bank's official number or branch; never make a call using this method. |
| Telugu | Stop. Likely a scam | దయచేసి ఆపండి. | Please stop. |
| Telugu | Stop. Likely a scam | ఇది మోసం అయ్యే అవకాశం చాలా ఎక్కువ | This is a very big scam with high risk. |
| Telugu | Likely a scam... | ఇది మోసపూరితమైనది అయ్యే అవకాశం చాలా ఉంది. | There is a good chance that this is a scam. |

**Small, open:**

- **g. Odd wording, by my reading:** "pushes you to contact" is a physical push in Bengali and Punjabi. "Utility bill" is "usage fee" in Tamil. The Odia lines switch between the polite and the familiar "you", Kannada says a signed copy "is needed", where the English says "may". Bengali spells "Nipta" in two ways on the first screen.

**Raw back-translations that differed from the English on 25 December, before the scam lines were redone** (Sarvam Translate, exactly as they came back):

| English line | Language | Came back as |
| --- | --- | --- |
| Stop. Likely a scam | Gujarati | Hold on. This may be a scam. |
| | Malayalam | Stop. This could be a scam. |
| | Tamil | Hold on, this may be a scam. |
| | Telugu | Stop. This may be a scam. |
| Likely a scam. Contact your bank only through its official number or branch, never through this message. | Bengali | This is likely a scam. Contact your bank through its official number or branch, not through this message. |
| | Gujarati | This is likely a scam. Contact your bank through their official number or branch, never through this message. |
| | Kannada | This may be a scam. Contact your bank only through its official number or branch, never through this message. |
| | Malayalam | This could be a scam. Contact your bank only through their official number or branch, never contact through this message. |
| | Odia | This could possibly be a scam. Contact your bank through its official number or branch, and not through this message. |
| | Tamil | This could be a scam. Contact your bank's official number or branch only, never contact through this message. |
| | Telugu | This may be a scam. Contact your bank only through its official number or branch, never through this message. |
| It asks for an OTP, PIN, password or card details. A real bank never does. | Tamil | This asks for an OTP, PIN, password, or card details. A genuine bank would not ask for this. |
| Not sure. Check with your bank's official number before doing anything. | Tamil | I don't know. Before doing anything, call your bank's official number and ask. |
| | Punjabi | It's not certain. Before doing anything, call your bank on its official number and ask. |
| We couldn't find a deadline we're sure of in this photo. | Bengali | We can't find any legitimate expiration date on this picture. |
| | Gujarati | We did not receive any specific time frame in the photo. |
| | Kannada | We did not receive a valid deadline in this photo. |
| | Malayalam | I could not find an accurate end date in this photo. |
| | Marathi | We did not receive a valid deadline for this photo. |
| | Odia | We didn't receive a confirmation email with the photo. Sent again alone: We could not find the exact time period in this photograph. |
| | Tamil | We could not find any legitimate expiration date on this photo. |
| | Telugu | We could not find an accurate date on this photo. |
| No warning signs found. | Marathi | No danger signs were found. |

By my reading, the "only" missing in Bengali, Gujarati and Odia is in the lines themselves, the Odia deadline line is right, and the other deadline lines are close enough.

**What was sent, and what wasn't.** All the safety lines would have cost about ₹41, and the cap was ₹15. I spent ₹14.28. Sent, in all nine languages: the scam title, "Don't click any link...", the OTP line, "likely" and "not sure", the first sentence of "no warning signs", the last date, "no deadline", "we don't know the last date", "the last date has passed", "today is the last day" and "38 days left". **Not sent, only read by me:** the net banking line (its "never" sentence is the same as in the OTP line), the other scam reasons, the 1930 line, "Not sure about this one", where to find the official number, "1 day left", and everything outside the safety lines.

**Checked and fine:**

- **The guard:** all 1,437 translated lines keep their placeholders, numbers, ₹ amounts and web addresses. I damaged lines in about 14,000 ways, and every damaged or missing line showed in English instead. That was at `8895a10`; a and b have since taken out three more, so 1,434 are left. The redone lines pass the guard too. With three more in English only, 1,431 were left at `c15eee6`. Those three are back, so it's 1,434 at `1e3372b`. The guard can't notice a changed meaning, such as a and b.
- **English underneath:** the scam title, all nine reasons, "Don't click...", the 1930 line, all three results, the last date, "no deadline", "the last date has passed" and the task list.
- **The machine-translated note** shows in the new language and in English on every screen, except the letter and the practice. Those show "This part is only in English and Hindi" in both.
- **Script and layout:** 32 screens in each of nine languages, at 375 and 320 pixels wide. Every letter has a real shape, with no empty boxes, and no button text overflows. I planted nine faults to test this check, and it caught all nine. Repeated at `b83deac`, `c15eee6` and `1e3372b`: 288 screens at each width, nothing found.
- **Unchanged:** 30 of 30 letters, 15 of 15 held-out messages, the clerk's voice, and the code for scam rules, reading letters, the steps, the letter to the bank and the practice.

**Not checked:** a real phone (this was Chrome on a Mac, which has its own fonts, so please open Odia, Malayalam and Punjabi on an iPhone and an Android phone), and how the nine saved recordings sound.

### 13. Hindi on the first screens: no problems found, approved by the owner

Reviewed at `1ab2e8c`. **The owner reviewed and approved Part 11 on 26 December**, with one correction: "ख़ुद" in S29. That's in `ec24252`, and it's the only word that changed in the app. Two older lines in the voice practice, H36 and H54, got the same dot in `69b49cc`, and a test now fails if it goes missing.

**I read every new Hindi line against its English. No "not" or "never" is lost, no warning is weaker by my reading, and no number is wrong.**

**Checked and fine:**

- **Every screen from the start to "Is this right?"**, in Hindi and English, at 320 and 375 pixels wide: 54 screens at each width, nothing cut off or too wide. That includes all nine scam reasons, all twelve messages about a photo, passed and near dates, joint accounts, and a letter that isn't KYC.
- **No English is left on the Hindi screens** except the letter's or message's own words, names, short forms such as "ID", and the English kept on purpose under the scam result.
- **The scam warning** has one button and one language list. Switching between Hindi, English and Tamil in the middle of a warning changes the warning and keeps it on screen. An error message follows the language too.
- **The review sheet matches the app:** all 88 lines are in it. Four are shown there with an example in place of the changing part.
- **Unchanged:** the scam rules, reading letters, the practice and the letter to the bank. The nine other languages still pass on 288 screens at each width.

**Not checked:** a real phone.

### 14. README: fixed

**Fixed in `74bd1da`, and confirmed:** a to d below. The scam check is now described exactly as the code does it, including the two exceptions. I compared that text with `src/lib/read-letter.ts`. The new picture at the top shows only the made-up sample letter and scam message.

First reviewed at `5b85067`. I checked every number and claim against the code and my own records, and followed "Run it on your computer" in a fresh copy with no key and no private messages.

**What was wrong:**

- **a. "15 private scam messages" is wrong.** They are 8 scams and 7 genuine bank messages. Suggested: "15 private test messages, some scams and some genuine".

**What was missing:**

- **b. "30 of 30 right"** is measured on answers that Sarvam gave once and that are saved in the repo. The table didn't say so, and a new live reading can differ.
- **c. "Only if both warn"** has two exceptions in the code. If the second opinion fails, the letter reader's exact quotes are enough. For a message too short to be a letter, the second opinion alone is enough. Suggested: "normally only if both warn".
- **d. "What stays on your phone"** leaves out the random ID that is used to count the daily limits. It's kept in the browser and sent with each request.

**Checked and right:** 16, 2 and 2 for the new scams, 0 false alarms, and 3 of the older 40. The make-up of the 30 letters, and all four bad copies giving the right date. The products and model names, the daily limits, 45 days, about ₹0.6 for each letter, and the Node versions. Nothing is translated live, and there is no login or tracking code. The scam picture really is read live on the site. Without a key, all 30 pictures give the right answer in the browser (the blurry one asks for a clearer photo first), `npm test` passes, and `npm run eval` ends with GATE NOT PASSED as described. No key, private link or confidential name is in it.

### 15. Remembering the language: no problems found

Reviewed at `794a6f9`. Nipta opens in the language picked last time. The choice stays in the browser, no cookie is set, and nothing sends it to a server. If the browser refuses storage, Nipta opens in English without an error.

**New lasting tests:** two in the browser test, now 8 in all, and the language file is on the list of files that may not talk to a server. I planted three faults in copies of the app (not saving, crashing without storage, and setting a cookie), and the browser test caught all three. All languages still pass on every screen at 320 and 375 pixels.

**Not checked:** a real phone. Private browsing may forget the language, which is expected.

### 16. "Nothing has changed": the app promised too much (fixed)

**Fixed in `87ad5c8` with the owner's wording of 26 December, and checked.** On 27 December the owner chose the final Hindi for two words of it, "मौजूद … वैधता". `tests/eval/plan-lines.test.ts` holds that text, and it is in the app since `285610d`.

**What I checked:** the old promise is gone in all 11 languages, on the steps and on the task screen. R3 in the rules file now has the exception. It also marks "Take your ID and address proof with you" as Nipta's own tip, not an RBI rule.

**The nine translations:** I had the riskiest part ("The bank may still ask for new documents, for example if…") translated back in Telugu, Odia, Bengali, Punjabi, Tamil, Kannada and Malayalam. All seven kept "may" and the example. In Telugu I also sent the last sentence: the advice came back right, but without "just in case". **Not sent back:** Marathi and Gujarati, and the short sentence "This is usually enough" in every language. I read those myself and saw no problem, but I'm not a native reader. This cost ₹1.96 of the owner's ₹2.

**New lasting test:** `tests/eval/plan-lines.test.ts` holds the owner's words, and fails if the old promise comes back.

What was wrong:

**This is an older line, not part of `84ce8d8`. I missed it in my earlier reviews.**

- **What the app says** (E6, the steps for "Nothing has changed"): "Give a self-declaration that your KYC details have not changed. That is enough. You don't need new documents." The Hindi says the same, and so does R3 in `docs/kyc-rules.md` ("a self-declaration is enough").
- **What RBI says:** that is the normal case, with an exception. If the bank's copies don't meet today's standards, or have expired, it needs fresh documents **even when the customer's details are the same** ([KYC Directions](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=13141), para 42(5)(i)). RBI told the public the same on [5 January 2023](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=54998), points 2 and 3.
- **Why it matters:** someone whose old ID has expired is told they need nothing, and may find out only when the bank refuses, close to the last date.
- **See it:** sample letter, "Correct", "What do I need to do?", "Nothing has changed".
- **Suggested English:** "Give a self-declaration that your KYC details have not changed. That is usually enough. The bank may still ask for new documents, for example if the ones it has have expired."
- **The nine other languages** reuse this line's translation for the next step on the task screen too. After a change they show English until the line is translated again, which costs credit.

### 17. If the bank doesn't reply (R12): the facts are right

Reviewed at `84ce8d8`.

**Checked on RBI's own pages, 26 December:**

- **R12:** the bank first, 30 days or longer for some complaints, 90 days, whichever is later, cms.rbi.org.in, and no fee. All match the [FAQ](https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=153) (questions 9, 16, 17 and 21), and its Hindi page has the same numbers. The email address, the helpline, the small banks that aren't covered and the 10 banking outlets are right too.
- **R8** ("may") and **the acknowledgement** ("must", with the date of receipt) match para 42(7) and 42(5)(iii). The page says it was updated on 27 November 2026.
- **Not checked:** the scheme's own PDF. That site only lets people in, so somebody has to open it by hand.

**On the screen:** the lines show only after "I gave it to the bank", and go away when the task is done. They fit at 320 and 375 pixels in all languages. The web address is plain text, not a link.

**Small points:**

- **a. R11's source link was dead. Fixed in `33ebc22`, and the new sources are right.** `FAQView.aspx?Id=173` now says "No records found". RBI's [PDF of 9 June 2025](https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/KYC09062025.pdf) still has question 12, and it says what R11 says. It was written for the older KYC Directions.
- **b. When the 30 days start. Fixed in `87ad5c8`, in English and Hindi, with the owner's change.** They run from the day the bank gets the **complaint**, not the KYC papers. The lines come right after "I gave it to the bank", so a quick reader could count from the wrong day. "If the bank doesn't reply **to your complaint** within 30 days" would rule that out.

**The Hindi in Part 12:** I found no line that is stronger or weaker than the English. The numbers, the address, "free" and "whichever is later" are all there, and the scheme's name is the one RBI uses. U3 has the same gap as b. I'm not a native reader, so the owner decided: approved on 26 December, and in use since `87ad5c8`.

**The nine other languages** (`54464ea`, read on 27 December):

- I read all 54 lines. In every language, "first" with the bank, the 30 days for an answer to the complaint, the web address, "free" and the longer wait are there.
- **The 90 days** are clear in eight languages. In Bengali, Marathi and Odia the first sentence is clumsy, but the second one settles it: count from the later of the two dates.
- **Tamil, the 90 days: shows the English since `178530e`.** The word for "whichever is later" came back as "பிந்தமோ". I don't know it as a Tamil word, and would expect "பிந்தையதோ". A reader could be unsure which date counts.
- **Small, can stay:** in Marathi and Telugu the scheme's year stands alone at the end ("…, 2026."). Tamil calls RBI "ரிசர்வ் வங்கி" (Reserve Bank), like its other lines.
- **Not done:** these lines weren't translated back, because no more spending was approved, and no native reader has seen them.

**New lasting tests:** the exact English, and which number stands in which line, in all 11 languages, and that the 90 days count from the later date (`tests/eval/tasks.test.ts`). The browser test checks when the lines show. Three planted faults were each caught: a wrong number of days, the two numbers swapped in the Hindi, and the lines staying after the task is done.

### 18. Lines in English without a language mark (small, partly fixed)

In the nine other languages, some lines stay in English because their translation was turned down or never made. Without a mark in the page, a screen reader may read them aloud with, say, a Kannada voice, which is hard to follow. Sighted users notice nothing.

**Fixed in `178530e` and `15d00fd`:** the complaint block, and the lists of steps, documents and IDs on the "What to do" screen. **Still open:** the "Good to know" notes on that screen, and the other screens. It can wait until after the hackathon.

### 19. "Only my address has changed": the new line is right

Since `15d00fd` the third of the four steps says "The bank may also ask for proof of the new address." The owner approved the English and the Hindi. The nine other languages show it in English, marked as English.

- **The fact:** it matches para 42(3)(iii) of RBI's KYC Directions, where the bank may ask for this if its own policy says so. The app says "may", and doesn't list the proof as something the user must bring.
- **Nothing contradicts it:** no other line in the app says that documents aren't needed when the address has changed.
- **A lasting test:** `tests/eval/plan-lines.test.ts` holds the approved words in all 11 languages.

## Step 6: checked and fine

- **What the clerk says:** 42 fixed lines in English and Hindi. **None states a date, fee or consequence.** The only documents named are the ones in R3 to R7 and R9. The AI can't add to them.
- **What the feedback says:** I listed the feedback for every possible set of answers, 174 different lines. The same is true of all of them.
- **The AI only answers yes or no.** When I made it send back a fee, a date and a threat as well, none of it reached the screen. If it quotes words the person didn't say, the answer doesn't count.
- The user's own words are shown under "You said". If someone says "Rs 500 before Monday", they see that there, and the clerk doesn't repeat it.
- **Sound:** all 42 lines use clips identical to what Sarvam returned for exactly that text. I haven't listened to them.
- Six turns at most, one repeat for each question, and two lines of feedback.
- If the microphone is refused, the user can type. If Sarvam is down, they can check their own answer and carry on. Tested with a fake Sarvam in a phone-sized window.
- When this was reviewed, the public site didn't listen or spend. It has since been switched on, within the daily limits in item 8.
- **New lasting test:** `tests/eval/practice-lines.test.ts` fails if a clerk or feedback line gains a date, fee, consequence or unknown document. I proved it by adding bad lines to a copy.

## Fixed in this review (25 December, morning)

- **Item 6, praising the wrong ID:** code now checks every document named against the rules, even if the AI accepts it. A ration card, an electricity bill or an office ID no longer counts, and the clerk asks again. The feedback can name only the documents the rules list for that case.
- **Item 7, saving what people say:** nothing from the practice or a real letter is written to disk any more. The privacy note now also covers typed answers. No recording or answer from the practice is in the saved files on this computer.
- **Back from the practice** returns to the plan or the letter, whichever the user came from. Checked in the code, not clicked through.
- **"Take the bank's letter with you"** is gone.
- **Hindi review sheet:** it now covers every Hindi text on screen. The owner has since approved it, and the seven consequence sentences are on.

## Fixed on 25 December, night

- **Item 1, address lines:** all five examples now give one holder. "and", "&" or "joint" is needed for a second one. If two names aren't joined, the app asks. Letter 04 is still joint.
- **Item 3, Back:** the name, account ending and change all survive Back, the practice and a change of language. A new letter starts clean.
- **Item 4, printing:** one page, with only the letter.
- **Item 5, copies:** every version offers "a copy of" the ID and PAN card, in English and Hindi.

## Fixed before this review

- **Invented facts:** the AI may now use only approved sentences, with gaps that code fills in. See the test below.
- **Corrected dates:** letter 07, misread as 19 January and corrected to 10 January, no longer shows the old date.
- **Joint accounts:** the word "joint" alone no longer decides. The user confirms the names.
- **H04, H06 and H07** pass.
- The "originals and one copy" tip appears only for "other change", the PAN plan allows other ways of sending, and "Check your letter to see which..." replaces the old claim.

## Checked and fine

- **Bad answers, both screens:** I put 44 invented documents, fees, dates, consequences and tricks into the explanation and all 12 versions of the bank letter, before, after, inside and in place of good sentences. That made 3,080 tries. **None got through.** 30 of them are now a lasting test, `tests/eval/bad-answers.test.ts`, which fails when the check is switched off.
- **The letter to the bank:** all 12 versions, English and Hindi, contain only fixed wording, the confirmed bank, today's date and what the user typed or chose. Empty fields become blank lines.
- Nothing is sent or stored while the user writes the letter.
- **Second opinion:** it can only make the warning stronger. All 4 scams are "likely", and every genuine letter is "no signs". The app never says "safe".
- The first 25 saved opinions match Sarvam's raw replies. Nothing else in the recordings changed.
- The saved audio belongs to the exact text shown for the sample letter.
- The app builds, and steps 1 to 6 worked in a phone-sized window in public-site mode on the night of 24 to 25 December.
- No keys or private links in any commit, and no held-out wording in the new code.
- **The five phone photos (26–30):** their answers are identical to the originals'. The files hold no location or phone details, and show nothing but the letter. In letter 29, Sarvam cut the letter's own date to "20 December 2". The app treats it as unknown and gets the deadline right, and a test now makes sure that a cut date is never guessed.
- **Near matches (`5968cde`):** when Sarvam slips while copying, the app shows the letter's own words. A changed day, month, year or number was refused every time, and "will now be closed" came back as the letter's "will not be closed".

Not checked: a photo of a letter on paper (the five phone photos show a screen), the phone's Back button from `12f5158` and the optional man/woman choice (code read, not clicked through), a real photo or practice on the live site, a real phone, a real microphone, the Share button, how the audio sounds, and Sarvam's latest TTS model, which isn't set up in this folder's `.env.local`.

**On the live site** I sent only the sample letter, a made-up practice number and one short sentence to read aloud. That sentence used one of the 20 readings for 25 December. It was sent before I had seen the new rule that tests never use the public limits.

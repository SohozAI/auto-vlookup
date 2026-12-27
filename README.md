# অটো ভি-লুকআপ — Auto VLookup

দুই বা একাধিক এক্সেল/সিএসভি তালিকা মিলিয়ে কোন তথ্য **সব ফাইলে আছে (কমন)** আর কোনটি
**সব ফাইলে নেই (আনকমন)** তা সঙ্গে সঙ্গে বের করার একটি অফলাইন টুল। VLOOKUP-এর মতো কাজ,
কিন্তু কোডিং বা সূত্র ছাড়াই।

An offline tool that compares two or more Excel/CSV lists and instantly shows
which records are **common to every file** and which are **missing from some
file** — like VLOOKUP, without formulas.

## ডাউনলোড / Download

- [Windows অ্যাপ (AutoVLookup.exe)](https://github.com/SohozAI/auto-vlookup/releases/latest/download/AutoVLookup.exe)
- [ব্রাউজার সংস্করণ (AutoVLookup.html)](https://github.com/SohozAI/auto-vlookup/releases/latest/download/AutoVLookup.html)

## মূল সুবিধা / Features

- ২ থেকে ৮টি পর্যন্ত ফাইল একসঙ্গে তুলনা।
- "কী করতে চান?" — কমন না আনকমন, বেছে নিয়ে এগোনো যায়।
- নাম-সদৃশ (সম্ভবত একই) মিল, একই ফাইলে ডুপ্লিকেট, তথ্য আলাদা — সব আলাদা তালিকায়।
- যে কলাম ধরে মিলবে ও আউটপুটে কোন কলাম থাকবে, নিজে বেছে নেওয়া যায়।
- এক্সেল হিসেবে ডাউনলোড; প্রতিটি কলামে এক্সেল-মতো ফিল্টার; ফিল্টার/খোঁজা অনুযায়ীই ডাউনলোড হয়।
- বড় তালিকাতেও (লক্ষাধিক সারি) দ্রুত চলে।

## গোপনীয়তা / Privacy

টুলটি **সম্পূর্ণ অফলাইন**। আপনার ফাইল ব্রাউজারের ভেতরেই পড়া হয় — কোনো তথ্য ইন্টারনেটে
বা অন্য কোথাও পাঠানো হয় না, কোনো সার্ভার নেই। শুধু আপনার বেছে নেওয়া কলামের নাম
(কোনো তথ্য নয়) ব্রাউজারে মনে রাখা হয়। এটি সরকারি সুবিধাভোগীর মতো সংবেদনশীল তালিকার
জন্য নিরাপদ রাখতে ইচ্ছাকৃতভাবে অফলাইন।

The tool is **fully offline**. Files are read inside the browser; nothing is
sent to any server or over the network.

## ব্যবহার / Usage

- **ব্রাউজার সংস্করণ:** `অটো-ভি-লুকআপ.html` ফাইলটি Edge বা Chrome-এ খুলুন।
- **ডেস্কটপ সংস্করণ (Windows):** `AutoVLookup.exe` চালান (সিস্টেমে WebView2 / Edge থাকতে হবে)।

## সোর্স থেকে তৈরি / Build from source

প্রয়োজন: Windows + Python 3.11, এবং ডেস্কটপ EXE-র জন্য .NET Framework 4.x (`csc.exe`)।

```sh
pip install fonttools brotli
python build.py
```

তৈরি হবে: `অটো-ভি-লুকআপ.html` (ব্রাউজার সংস্করণ) এবং `exe/AutoVLookup.exe` (ডেস্কটপ সংস্করণ)।

উৎস ফাইল: `template.html` (UI + CSS), `app.js` (মূল যুক্তি), `checks.js` (নাম মিল ও কলাম
সনাক্ত), `filter.js` (ফিল্টার), `exe/Program.cs` (WebView2 মোড়ক), `build.py` (সব একত্র করে)।
কোডের ভেতরে কোনো প্যাকিং/অবফাসকেশন নেই — বিল্ড সোর্স থেকে যাচাইযোগ্য।

## কোড সাইনিং পলিসি / Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

- **Author / Reviewer / Approver:** Monir Hossain — https://github.com/SohozAI

প্রতিটি রিলিজের সাইনিং অনুরোধ Approver হাতে অনুমোদন করেন। সোর্স ও বিল্ড স্ক্রিপ্ট এই
রিপোজিটরিতেই রক্ষণাবেক্ষণ করা হয়; প্রকাশিত বাইনারি এই সোর্স থেকে স্বয়ংক্রিয় (CI) বিল্ডের ফল।

## লাইসেন্স / License

- সোর্স কোড: MIT — © 2026 Monir Hossain ([`LICENSE`](LICENSE))
- বান্ডিল করা অন্যান্য উপাদান: [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)
- কালপুরুষ ফন্ট: SIL Open Font License 1.0 ([`assets/OFL.txt`](assets/OFL.txt))

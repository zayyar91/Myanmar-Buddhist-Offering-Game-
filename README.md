# Myanmar Buddhist Offering Gift Game

TikTok LIVE မှာ Gift ပို့သူတွေရဲ့ Avatar၊ Username နဲ့ Points ကို ပြသပေးတဲ့ web game starter.

## Deploy on Render
1. Render မှာ **New + → Web Service** ကိုရွေးပါ။
2. ဒီ GitHub repository ကိုချိတ်ပါ။
3. Runtime: Node
4. Build Command: `npm install`
5. Start Command: `npm start`
6. Environment Variables:
   - `TIKTOK_USERNAME` = `zynttservice`
   - `DEMO_MODE` = `false`
7. Deploy ပြီးရင် Render URL နဲ့ `/health` ကိုဖွင့်ပြီး server အခြေအနေစစ်ပါ။

## Notes
- `tiktok-live-connector` သည် community package ဖြစ်ပြီး တရားဝင် TikTok API မဟုတ်ပါ။ TikTok ပြောင်းလဲမှုကြောင့် LIVE မချိတ်နိုင်သည့်အခြေအနေ ရှိနိုင်ပါသည်။
- LIVE မစတင်ထားလျှင် gift sender များ မပေါ်ပါ။
- `DEMO_MODE=true` သည် စမ်းသပ်ရန်သာဖြစ်သည်။
- Points ကို gift diamond count × repeat count အဖြစ်တွက်ထားသည်။

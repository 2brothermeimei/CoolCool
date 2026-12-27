# 一轉力力空手・八方向動作試作

這一版保留已確認的右下 22 幀與腳底定位，再補 110 幀。試作圖集共 240 幀，其中 132 幀為本輪四組動作，另外 108 幀沿用 EA。線上遊戲、廣場力力、諾亞和技能數值都維持原樣。

## 八方向預覽

各張 GIF 由打包後的圖集和 EA 調色盤還原。上排依序是南、西南、西、西北，下排是北、東北、東、東南。

| 動作 | 原尺寸 | 放大與逐幀檢查 |
| --- | --- | --- |
| 走路，每方向 8 格 | ![走路](walk-8dir-1x.gif) | [4 倍](walk-8dir-4x.gif) · [逐格](walk-frames.png) |
| 摩拳擦掌，每方向 3 格 | ![摩拳擦掌](ready-8dir-1x.gif) | [4 倍](ready-8dir-4x.gif) · [逐格](idle-frames.png) |
| 普攻，每方向 5 格 | ![普攻](attack-8dir-1x.gif) | [4 倍](attack-8dir-4x.gif) · [逐格](attack-frames.png) |
| 施法，每方向 6 格 | ![施法](cast-8dir-1x.gif) | [4 倍](cast-8dir-4x.gif) · [逐格](cast-frames.png) |

- 走路每格 95 ms，一輪 760 ms。GIF 以 10 ms 為單位，保留整輪時間。待機和走路各畫八個方向。
- 摩拳擦掌預覽依第 1、2、3、2 格往返，兩端各停 270 ms，中間各 130 ms，一輪 0.8 秒。[三格順播](idle-8dir-4x.gif) 供對照。遊戲目前依頭部朝向選待機格，尚未自動循環摩拳擦掌。
- 普攻與施法由技能觸發。循環預覽每格 100 ms。沿用遊戲既有的四組共用方向，南與西南、西與西北、北與東北、東與東南各共用一條。普攻第 3 格出拳，施法第 4 格抬爪。

## 一轉持救世劍・站姿審稿

![右爪持劍八方向](sword-review.png)

依照「力力正常右手持劍」參考圖，右爪握在星形柄尾與護手之間，左爪空著。轉身時劍尖跟著前方轉動，劍柄和劍身依視角被遮住。這張圖只供確認姿勢，尚未加入遊戲圖集。

[六個方向的握劍特寫](sword-grips.png) 由上至下分別是南與西南、北與東北、東與東南。南與西南沿用手修的兩格，爪尖從上方扣住劍柄，掌心從下方托住。其餘四格依視角保留爪尖與握柄的交疊。西與西北的右爪被身體遮住，維持原圖。

| 方向 | 握法和遮擋 |
| --- | --- |
| 南、西南 | 畫面左側的右爪握劍，劍尖指向左下。 |
| 西 | 靠近鏡頭的左爪自然垂下，右爪藏在遠側，護手和劍身從身前往左伸出。 |
| 西北 | 身體擋住右爪與護手，畫面左下只露出一截劍刃，右後方露出星形柄尾。 |
| 北、東北 | 右爪位於畫面右側，劍尖指向右下。正背面看不到臉頰，轉向東北才露出臉頰。 |
| 東、東南 | 靠近鏡頭的右爪握住劍柄，柄尾朝後。東南向的劍身從腿前斜向右下。 |

站姿八個方向的劍尖都高於腳底。未來製作動作條時以身體中心和腳底定位，另檢查走路時劍尖的最低點。

## 尺寸與場景檢查

![諾亞、廣場力力、原版力力與右下試作](compare.png)

[右下四組原始試作](frames.png) 保留作為比對基準。每張動作條採用同一縮放比例。待機和走路高度為 73 至 75 px，錨點在腳底上方 4 px。

瀏覽器載入本機試作圖集，在出征場景逐格檢查 176 個播放位置，涵蓋 132 個不同影格。檢查項目包括貼圖索引、腳底錨點、待機與步行高度，以及八方向步行從第 8 格回到第 1 格。地圖移動時腳掌相對地面的滑動量仍待確認。

## 重現

從儲存庫根目錄執行。製作環境使用 Pillow 13.0.0、NumPy 2.3.5，瀏覽器測試使用 Playwright 與 Chromium。若需指定瀏覽器，可設定 CHROME_PATH。

```sh
python3 scripts/build-chrono-walker-sprites.py
node --test tests/standalone-chrono-walker.test.mjs tests/standalone-noah.test.mjs
mkdir -p test-results/chrono-se
CHRONO_SE_PILOT=frames CHRONO_CAPTURE=test-results/chrono-se node tests/chrono-walker-browser.mjs
CHRONO_SE_PILOT=smoke node tests/chrono-walker-browser.mjs
```

腳本只將圖集與預覽寫入本目錄。測試時由 Playwright 覆寫本機試作的三個請求。未設定 CHRONO_SE_PILOT 時使用原有遊戲素材。

## 尚未繪製的新版動作條

[初創空手基準圖和 24 張動作條](../../sprite-src/chrono_walker/1/bare/) 已放入來源目錄。這套還缺 25 張。其餘七套的動作條尚未製作。

| 檔名 | 缺少的方向 |
| --- | --- |
| sit_all.png | 一張八方向坐姿 |
| pickup、ready、attack2、attack3、hurt、dead | 各需 sw、nw、ne、se |

檔名 ready-8dir 的 GIF 是待機往返預覽，與尚未繪製的戰鬥預備動作 ready 分開。

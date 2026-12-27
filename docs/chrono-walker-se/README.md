# 一轉力力・空手與救世劍八方向步行試作

空手圖集有 132 幀新版動作，另外 108 幀沿用 EA。持劍圖集有 78 幀新版動作，另外 162 幀沿用 EA。兩份圖集只供本機測試，線上遊戲、廣場力力、諾亞和技能數值都維持原樣。

## 空手八方向預覽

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

## 一轉持救世劍・正握定案

![作者親修的八方向站姿](sword-review.png)

[六個方向的握劍特寫](sword-grips.png) 由上至下分別是南與西南、北與東北、東與東南。手背遮住掌中的握柄，爪後仍露出短柄與星形柄尾。[逐向規格與修正紀錄](../../sprite-src/chrono_walker/1/sword/) 收錄與上一版的差異。

## 八方向持劍走路

![持劍八方向走路](sword/walk-8dir-1x.gif)

[出征場景逐向預覽](sword/walk-scene.gif) · [半速對照，左舊右新](sword/walk-wrist-review.gif) · [放大四倍](sword/walk-8dir-4x.gif) · [逐格核對 64 個姿勢](sword/walk-frames.png)

每個方向獨立繪製八格。正面看雙腳各自在身體一側換步。朝西看近側空手擺動，西北看劍刃和柄尾分別從身體兩側露出。朝東看近側握劍爪，藍柄止於拳背邊緣。

八方向並排版使用圖集原速，每格 95 ms。遊戲會另外調整播放速度。本次持劍測試角色的播放倍率約 1.66，走一輪約 0.46 秒。場景版將瀏覽器固定位置的逐格截圖按這個速度串接，每個方向走兩輪，方便檢查角色輪廓。地面保持靜止。

半速對照每格 190 ms。左邊是修正前的 [8e6e0b4](https://github.com/AdultCornSoup/ACS-R/commit/8e6e0b41e74ec183fdbcab258e69d3ae2d00a35f)，右邊是手腕帶動劍身的版本。以調色盤還原後最外側藍色劍尖相對腳底的高度計算，正面八格的高低差由 1 px 增至 6 px。八方向高低差在 6 到 9 px 之間。

## 右下持劍試作

| 動作 | 原尺寸 | 放大檢查 |
| --- | --- | --- |
| 待機 3 格 | ![待機](sword/idle-1x.gif) | [呼吸時的握點與劍尖](sword/idle-4x.gif) |
| 走路 8 格 | ![走路](sword/walk-1x.gif) | [握劍手臂與步伐](sword/walk-4x.gif) |
| 普攻斜劈 5 格 | ![普攻斜劈](sword/attack-1x.gif) | [肩旁舉劍，轉身斜劈](sword/attack-4x.gif) |
| 持劍施法 6 格 | ![持劍施法](sword/cast-1x.gif) | [劍尖畫弧，第 4 格左爪推出](sword/cast-4x.gif) |

[逐格檢查](sword/frames.png) · [原尺寸對照](sword/compare.png) · [作者提供的原始 WebP](../../sprite-src/chrono_walker/1/sword/approved-8dir.webp)

待機三格都睜眼，遊戲依頭部朝向選格。走路每格 95 ms，其餘預覽每格 100 ms。持劍普攻和施法沿用正右與右下的共用索引。加上八方向走路和右下待機，持劍共 78 幀覆蓋 89 個播放位置。持劍版另保留 EA 的第 14 個動作 `chrono_moon_cast`，月斬仍使用原有 10 格序列。

### 斜劈與施法

- 普攻從近側肩旁舉劍，屈肘轉身讓劍尖越過胸前，重心再壓向前腳，劍刃斜落至右下。原本的刺擊保留成備案，可看[原尺寸](sword/alternates/thrust-1x.gif)或[四倍預覽](sword/alternates/thrust-4x.gif)。試作圖集只載入斜劈。
- 施法開頭看向懷錶，右爪把劍平舉再斜抬。第 4 格劍尖朝上，左爪同時向外推出，接著沿斜線落劍回到身側。保留原本首尾兩格，起手和收勢能接回原動作。
- 走路修正保留斜劈、持劍施法、待機、空手動作與技能判定。

## 尺寸與場景檢查

![諾亞、廣場力力、原版力力與右下試作](compare.png)

[右下四組原始試作](frames.png) 保留作為比對基準。每張動作條採用同一縮放比例。待機和走路高度為 73 至 75 px，錨點在腳底上方 4 px。

瀏覽器在出征場景檢查空手 176 個與持劍 89 個播放位置。檢查項目包括貼圖索引、腳底錨點、待機與步行高度，以及兩套各八方向步行從第 8 格回到第 1 格。持劍另以八組方向鍵輸入各推進 64 次，每次 1/60 秒，核對實際位移、方向和連續換格。地圖移動時腳掌相對地面的滑動量仍待確認。

## 重現

從儲存庫根目錄執行。製作環境使用 Pillow 13.0.0、NumPy 2.3.5 和 Node.js。持劍步行打包使用專案已有的 pngjs，瀏覽器測試使用 Playwright 與 Chromium。若需指定瀏覽器，可設定 CHROME_PATH。

```sh
python3 scripts/build-chrono-walker-sprites.py
node --test tests/chrono-walker-sword-motion.test.mjs tests/standalone-chrono-walker.test.mjs tests/standalone-noah.test.mjs
mkdir -p test-results/chrono-se
CHRONO_SE_PILOT=frames CHRONO_CAPTURE=test-results/chrono-se node tests/chrono-walker-browser.mjs
CHRONO_SE_PILOT=smoke node tests/chrono-walker-browser.mjs
```

腳本只將圖集與預覽寫入本目錄。場景版和半速對照是本輪驗收紀錄，重新打包時會保留。測試時由 Playwright 載入空手和持劍各三個試作檔。未設定 CHRONO_SE_PILOT 時使用原有遊戲素材。

## 尚未繪製的新版動作條

[初創空手](../../sprite-src/chrono_walker/1/bare/) 已有 24 張，還缺下表 25 張。[初創持劍](../../sprite-src/chrono_walker/1/sword/) 已有 11 張，除了下表以外，還缺七方向的待機，以及西南、西北、東北的普攻和施法，共缺 38 張。其餘六套的動作條尚未製作。

| 檔名 | 缺少的方向 |
| --- | --- |
| sit_all.png | 一張八方向坐姿 |
| pickup、ready、attack2、attack3、hurt、dead | 各需 sw、nw、ne、se |

檔名 ready-8dir 的 GIF 是待機往返預覽，與尚未繪製的戰鬥預備動作 ready 分開。

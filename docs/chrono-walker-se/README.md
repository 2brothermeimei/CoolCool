# 一轉力力空手・右下方向試作

### 摩拳擦掌

![待機往返](ready-idle-4x.gif)

[原尺寸往返預覽](ready-idle-1x.gif) 使用第 1、2、3、2 格，雙爪在兩端各停 270 ms，中間各 130 ms，一輪 0.8 秒。這是審稿用的播放節奏。頭部朝向與腳底保持穩定，動作集中在胸前。

### 四組動作

本次先看 22 幀的造型、比例、腳底及動作。預覽使用 EA 原有的調色盤和其餘 218 幀，沒有改動線上資產或職業能力。下列 GIF 在深色底循環，方便檢查接縫。攻擊與施法實際由技能觸發，待機由遊戲依頭部朝向選格。

| 動作 | 原尺寸 | 4 倍 |
| --- | --- | --- |
| 走路 8 幀 | ![走路](walk-1x.gif) | ![走路放大](walk-4x.gif) |
| 待機 3 幀（原速） | ![待機](idle-1x.gif) | ![待機放大](idle-4x.gif) |
| 普攻 5 幀 | ![普攻](attack-1x.gif) | ![普攻放大](attack-4x.gif) |
| 施法 6 幀 | ![施法](cast-1x.gif) | ![施法放大](cast-4x.gif) |

## 尺寸與逐幀檢查

![諾亞、廣場力力、原版力力和本次試作](compare.png)

![四組動作](frames.png)

- 按整張動作條的來源解析度校準。單排待機原畫以 648 px 為基準，雙排原畫以 390 px 為基準，統一換算到 74 px。沒有逐格等高縮放。待機及步行為 73 至 75 px，錨點在腳底上方 4 px。
- 遊戲步行每幀 95 ms。GIF 以 10 ms 為單位，八格總共 760 ms。其他動作每格 100 ms。
- 空手圖集既有 13 個動作。普攻與施法沿用原有 E／SE 共用索引，沒有新增替代方向。持劍版另有月斬專用動作，這次不動。
- 瀏覽器中以指定影格檢查圖像與腳底，沒有量測地圖移動中腳掌相對地面的滑動量。請留意第八格到第一格的換步，以及尾巴和懷錶是否自然。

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

[核准的基準圖與本次四張動作條](../../sprite-src/chrono_walker/1/bare/) 只用於初創空手。這一套還缺以下 45 張，待確認試作後再補。其餘七套各 49 張尚未進入這輪製作。

| 檔名 | 缺少的方向 |
| --- | --- |
| idle、walk | s、sw、w、nw、n、ne、e |
| sit_all.png | 整張八方向坐姿 |
| attack、cast | sw、nw、ne |
| pickup、ready、attack2、attack3、hurt、dead | sw、nw、ne、se |

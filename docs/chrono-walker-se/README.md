# 一轉力力・空手與救世劍八方向動作

初創空手與救世劍各有 240 個姿勢，兩套都已接入遊戲。創角、角色列表和出征共用同一套造型。角色列表另有精簡版的待機、走路及備戰快取。男女角色共用圖集，沿用原有調色盤、動作索引和播放時長。單人出征同步調整步頻、橫掃爪收尾與擺針施法，保留原有技能數值。

![上排為創角與角色列表，下排為持劍出征與月半月半斬](motion/installed.jpg)

## 落地與蹬離

![持劍同速步行，左側為前一版，右側為新步態](motion/gait.gif)

上排正面，下排側面，皆以半速播放。左側為 [d94a96f](https://github.com/AdultCornSoup/ACS-R/commit/d94a96f938b90b33e61bc5c28ffdb7b705f920b3)，右側保留同一套移速、步頻與角色圖層偏移，只換步行姿勢。可另看 [空手八方向](walk-8dir-4x.gif) 和 [持劍八方向](sword/walk-8dir-4x.gif)。

兩套試作各更新 64 格步行，其他各 176 格不變。[步態程式](../../scripts/chrono-walker-gait.mjs) 在打包時安排兩腳相隔四格落地。正面保留抬腳露出肉墊的姿勢，支撐腳往後帶。側面由腳跟落地，身體越過腳掌後抬跟蹬離。空手與持劍的朝西起手不同，近側腿要配合手臂換邊。握點、劍刃、八格循環與地面錨點沿用上一版。

在 1280 × 900 的 Chromium 出征畫面，以每秒 60 步向前走。兩版都取第 0 至 8 步，間隔約 0.133 秒。四塊地面紋理都上移 19～20 px。於 344 × 240 的角色裁切畫面，取橫座標 175～186 之間至少有五個奶白色像素的最下方一列，追蹤畫面右側的支撐腳。

| 正面持劍 | 腳掌下緣的畫面高度 | 相對地面的垂直滑移 |
| --- | --- | --- |
| 上一版 | 第 171 列至第 172 列 | 20～21 px |
| 這一版 | 第 172 列至第 162 列 | 9～10 px |

這是單次支撐段的估算，仍有滑動。另比對兩套的八方向直走、每 16 步轉向和每 8 步急轉，合計 1,344 個時間點的座標、方向與動畫時鐘一致。未測手機實機或完整生存場次。

## 前一輪出征動作修正

| 片段 | 畫面看點 | 引擎驗證 |
| --- | --- | --- |
| [橫掃爪收手](motion/sweep.gif) | 左舊右新，三分之一速。在第 5 格多停 0.85 秒方便對照。 | 原本 500 ms 的五格動畫按動作鎖定時間縮放，每格約 70 ms。八方向各測每秒 30、60 步，16 次都從 4 格補到 5 格，仍於起手時造成傷害。 |
| [持劍步行](motion/walk.gif) | 左舊右新，半速。上排往前，下排往右。 | 依碰撞處理後的位移換格，每 68 個地圖單位跑完左右腳一輪，最高每秒 3.6 輪。支撐時角色圖層沿移動方向回帶，偏移最多 1.5 px，劍與手一起移動。 |
| [擺針畫弧](motion/wheel.gif) | 左側目標距離 105，右側 18。三分之一速，分別接在揮砍及出爪之後。 | 擺針照常飛出。如果正在攻擊，等角色恢復原圖集並解除動作鎖定後才播放一次六格施法。若擺針已收回或停用，略過這次手勢。後續攻擊仍可接手。 |

以 [fe4e3ea](https://github.com/AdultCornSoup/ACS-R/commit/fe4e3ea0db92450d43b8117ca33339d5cfc816ca) 為基準，在本機 Chromium 的 1280 × 900 出征畫面重播相同輸入。踏步出爪、橫掃爪與月半月半斬合計 48 組，起手後反向移動，逐步比對角色座標、鎖定、朝向和持劍切換，結果相同。兩次錄製的傷害擲值可以不同。擺針近身場景在約 0.42 秒與出爪同時發動，約 0.93 秒接上畫弧，因此手勢可能出現在回程。

**滑步仍可見。** 取正面持劍進入步行的前四個姿勢，從第 1 格開頭到第 4 格的最後一個模擬步。每秒 60 步時，舊版取第 0 至 12 步，新版取第 0 至 8 步。角色兩側四塊地面紋理分別上移 29 px 與 19～20 px，畫面右側腳掌的淺色下緣都下移約 1 px。這段相對滑移由約 30 px 降為 20～21 px。新版這段時間也從 0.20 秒縮短至約 0.13 秒，不能據此推算每秒或其他方向的改善幅度。

## 橫掃、直擊與月半月半斬

![出征場景，左欄空手，右欄持救世劍](attacks/scene.gif)

左欄空手，右欄持劍。由上到下依序是左上、右上、左下、右下。先側踏橫掃，再蹬地直擊。這段用出征場景定點截圖放大兩倍，每格 100 ms，兩組動作收尾各多停 300 ms 供對照。

| 動作 | 空手 | 救世劍 |
| --- | --- | --- |
| `attack2` 9 格 | [橫掃](attacks/attack2-8dir-4x.gif) · [逐格](attacks/attack2-frames.png) | [橫斬](sword/attacks/attack2-8dir-4x.gif) · [逐格](sword/attacks/attack2-frames.png) |
| `attack3` 8 格 | [直擊](attacks/attack3-8dir-4x.gif) · [逐格](attacks/attack3-frames.png) | [直刺](sword/attacks/attack3-8dir-4x.gif) · [逐格](sword/attacks/attack3-frames.png) |
| `chrono_moon_cast` 10 格 | 無 | [月斬](sword/attacks/chrono_moon_cast-8dir-4x.gif) · [逐格](sword/attacks/chrono_moon_cast-frames.png) |

普攻仍是五格斜劈。直刺留在替代攻擊欄位，沒有新增技能觸發。每個方向的橫掃和直擊都在第 5 格伸到最遠。以圖集腳底附近的奶白色腳掌外緣估算，直擊和直刺的後腳橫移在 2 px 以內。這項量測只涵蓋原地播放。

![在兩隻定點波利之間朝右施放月半月半斬](sword/attacks/moon-scene.gif)

出征測試固定前後兩隻波利的位置，讓引擎依每秒 60 步推進，每 3 步擷取畫面。月斬沿用持劍橫斬的 9 個姿勢，第 5 格連播兩拍，共 1 秒。第一拍緩速，第二拍只傷害前方目標一次，後方目標沒有扣血。沒有改動技能判定或數值。

[空手全動作圖](all-actions.png) · [持劍全動作圖](sword/all-actions.png)

## 坐下、拾取、備戰、受擊與倒地

![出征場景，左欄空手，右欄持救世劍](poses/scene.gif)

左欄空手，右欄持劍。由上到下依序朝左上、右上、左下、右下。這是出征場景定點截圖的兩倍放大對照。為了看清楚動作，拾取與受擊放慢到每格 150 ms，備戰播放兩輪，坐姿和倒地另加停留時間。遊戲原有播放時序維持不變。

| 動作 | 空手八方向 | 持劍八方向 | 圖集播放方式 |
| --- | --- | --- | --- |
| 坐下 | [放大](poses/sit-8dir-4x.png) | [放大](sword/poses/sit-8dir-4x.png) | 八方向各一張，同方向的三個頭部朝向共用一張 |
| 拾取 | [放大](poses/pickup-8dir-4x.gif) · [逐格](poses/pickup-frames.png) | [放大](sword/poses/pickup-8dir-4x.gif) · [逐格](sword/poses/pickup-frames.png) | 1、2、1 |
| 備戰 | [放大](poses/ready-8dir-4x.gif) · [逐格](poses/ready-frames.png) | [放大](sword/poses/ready-8dir-4x.gif) · [逐格](sword/poses/ready-frames.png) | 1、2、3、3、2、1 |
| 受擊 | [放大](poses/hurt-8dir-4x.gif) · [逐格](poses/hurt-frames.png) | [放大](sword/poses/hurt-8dir-4x.gif) · [逐格](sword/poses/hurt-frames.png) | 1、2、1 |
| 倒地 | [放大](poses/dead-8dir-4x.png) | [放大](sword/poses/dead-8dir-4x.png) | 每組一張 |

朝左上備戰時，右爪握劍藏在身後，近側左爪向前。朝右上拾取時，右爪收劍，劍尖避開伸向地面的左爪。倒地後劍平放在手邊。

除坐下外，這批動作沿用四組斜向。兩個定格沿用受擊第 2 格（`freeze`）與備戰第 1 格（`freeze2`）。坐下到倒地的版本 [1f6ae31](https://github.com/AdultCornSoup/ACS-R/commit/1f6ae3190a88f47bf1105adf685d4a86fa38bcfb) 與 [298348f](https://github.com/AdultCornSoup/ACS-R/commit/298348f66896065f7703bfb5d99fbd6a5d4c2c63) 比較，空手和持劍各更新 40 格，另外各 200 格的像素、尺寸與錨點完全相同。調色盤和動作索引也相同。

## 持劍待機、斜劈與施法

![出征場景的四組持劍動作](sword/spellblade-scene.gif)

上排是左上、右上，下排是左下、右下。這張動圖由出征場景定點截圖串接，放大三倍。為了看清楚起手，在斜劈與施法之間多停 350 ms。遊戲依頭部朝向選待機格，只有預覽會輪播三種站姿。

| 動作 | 原尺寸 | 放大與逐幀檢查 |
| --- | --- | --- |
| 待機，每方向 3 格 | ![持劍待機](sword/idle-8dir-1x.gif) | [4 倍](sword/idle-8dir-4x.gif) · [逐格](sword/idle-frames.png) |
| 斜劈，每組 5 格 | ![持劍斜劈](sword/attack-8dir-1x.gif) | [4 倍](sword/attack-8dir-4x.gif) · [逐格](sword/attack-frames.png) |
| 施法，每組 6 格 | ![持劍施法](sword/cast-8dir-1x.gif) | [4 倍](sword/cast-8dir-4x.gif) · [逐格](sword/cast-frames.png) |

待機八方向各自繪製。普攻和施法各畫四個斜向，南用西南、西用西北、北用東北、東用東南。三組新斜向採用和右下相同的時序。左上揮劍時，右爪被身體遮住，左爪仍在近側。左下的尾巴留在畫面右邊，施法第 2 格閉眼平舉劍。

[298348f](https://github.com/AdultCornSoup/ACS-R/commit/298348f66896065f7703bfb5d99fbd6a5d4c2c63) 新增 21 格待機、15 格斜劈、18 格施法。與 [dbb04bf](https://github.com/AdultCornSoup/ACS-R/commit/dbb04bf1e24ed6b8fa4d8f34b86b54bc1575b22a) 比較，持劍圖集其餘 186 格的像素與錨點都相同，包含全部 64 格走路。調色盤和動作索引也未更動。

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

八方向並排版使用圖集原速，每格 95 ms。遊戲會另外調整播放速度。上方場景版與手腕對照保留調整步頻及腳掌前的紀錄，當時每輪約 0.46 秒、地面靜止。新的地圖移動對照見「落地與蹬離」。

半速對照每格 190 ms。左邊是修正前的 [8e6e0b4](https://github.com/AdultCornSoup/ACS-R/commit/8e6e0b41e74ec183fdbcab258e69d3ae2d00a35f)，右邊是手腕帶動劍身的版本。以調色盤還原後最外側藍色劍尖相對腳底的高度計算，正面八格的高低差由 1 px 增至 6 px。八方向高低差在 6 到 9 px 之間。

## 右下持劍試作

| 動作 | 原尺寸 | 放大檢查 |
| --- | --- | --- |
| 待機 3 格 | ![待機](sword/idle-1x.gif) | [呼吸時的握點與劍尖](sword/idle-4x.gif) |
| 走路 8 格 | ![走路](sword/walk-1x.gif) | [握劍手臂與步伐](sword/walk-4x.gif) |
| 普攻斜劈 5 格 | ![普攻斜劈](sword/attack-1x.gif) | [肩旁舉劍，轉身斜劈](sword/attack-4x.gif) |
| 持劍施法 6 格 | ![持劍施法](sword/cast-1x.gif) | [劍尖畫弧，第 4 格左爪推出](sword/cast-4x.gif) |

[逐格檢查](sword/frames.png) · [原尺寸對照](sword/compare.png) · [作者提供的原始 WebP](../../sprite-src/chrono_walker/1/sword/approved-8dir.webp)

待機三格都睜眼。圖集走路每格 95 ms，其餘三個動作每格 100 ms。持劍版另保留 EA 的第 14 個動作 `chrono_moon_cast`，月斬仍使用原有 10 格序列。

### 斜劈與施法

- 普攻從近側肩旁舉劍，屈肘轉身讓劍尖越過胸前，重心再壓向前腳，劍刃斜落至右下。原本的刺擊保留成備案，可看[原尺寸](sword/alternates/thrust-1x.gif)或[四倍預覽](sword/alternates/thrust-4x.gif)。遊戲中普攻採用斜劈。
- 施法開頭看向懷錶，右爪把劍平舉再斜抬。第 4 格劍尖朝上，左爪同時向外推出，接著沿斜線落劍回到身側。保留原本首尾兩格，起手和收勢能接回原動作。
- 走路修正保留斜劈、持劍施法、待機、空手動作與技能判定。

## 尺寸與場景檢查

![諾亞、廣場力力、原版力力與右下試作](compare.png)

[右下四組原始試作](frames.png) 保留作為比對基準。每張動作條採用同一縮放比例。待機和走路高度為 73 至 75 px，錨點在腳底上方 4 px。

瀏覽器在出征場景檢查空手 456 個、持劍 536 個播放位置，共 992 個。檢查項目包括共用方向、貼圖索引、腳底錨點、待機與步行高度，以及兩套各八方向步行從第 8 格回到第 1 格。持劍另以八組方向鍵輸入各推進 64 次，每次 1/60 秒，核對實際位移、方向和連續換格。

用圖集最下方 8 列的奶白色腳掌估算雙腳中心，同方向的待機格左右變化最多 0.5 px。西南、西北、東北施法各為 1 px，原有東南為 1.5 px。這是定點量測，地圖移動時的滑步見上方「落地與蹬離」。

## 重現

從儲存庫根目錄執行。製作環境使用 Pillow 13.0.0、NumPy 2.3.5 和 Node.js 24。步行打包使用專案已有的 pngjs，瀏覽器測試使用 Playwright 與 Chromium。若需指定瀏覽器，可設定 CHROME_PATH。

```sh
python3 scripts/build-chrono-walker-sprites.py
node --test tests/chrono-walker-*.test.mjs tests/standalone-chrono-walker.test.mjs tests/standalone-noah.test.mjs
mkdir -p test-results/chrono-se
CHRONO_FRAMES=1 node tests/chrono-walker-browser.mjs
CHRONO_CAPTURE=test-results/chrono-se node tests/chrono-walker-browser.mjs
```

上述瀏覽器測試直接讀取遊戲素材。第一趟檢查兩套圖集的 992 個播放位置。第二趟跑兩套裝配與結算。兩趟都逐像素比對角色列表和出征的 30 格正面姿勢。僅在比對尚未採用的圖集時，才設定 `CHRONO_SE_PILOT=frames` 載入本目錄的素材並略過選角快取比對。

製圖腳本只寫入本目錄。日後採用新版本時，請將空手和持劍的 PNG、JSON 及相應調色盤同步到遊戲的 `assets/parts/`，再用 `npm run build:startup` 更新選角快取。核對 `assets/startup-packs.json` 內的角色列表和兩套姿勢包對應到新的檔案與雜湊值。

## 製作進度

[初創空手](../../sprite-src/chrono_walker/1/bare/) 和[初創持劍](../../sprite-src/chrono_walker/1/sword/) 各完成 49 張動作條。相較於上一版，各替換 68 個姿勢，原有 172 格的像素、尺寸與錨點均未改動。其餘六套的動作條尚未製作。

本目錄的 `ready-8dir` 預覽沿用早期命名，顯示待機時的摩拳擦掌。兩套圖集的 `poses/ready-8dir` 才是戰鬥備戰動作。

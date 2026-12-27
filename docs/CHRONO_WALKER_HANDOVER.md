# ACS-R｜一轉力力・時序行者開發交接

> **接手起點：**在 [獨立開發分支 feat/chrono-walker-first-playable](https://github.com/AdultCornSoup/ACS-R/tree/feat/chrono-walker-first-playable) 上繼續。這是可玩的**單人遠征原型**，不是已發布、已平衡或已全面測試的職業。本次交接只加入文件與驗收圖片，不改遊戲程式、素材圖集或 main。
>
> **閱讀標記：**「已確認」是使用者拍板的設計；「現行」是分支程式的實際行為；「暫定」是實作或設計稿中的待驗值；「未實作」不代表已規劃發布；「建議」不是新需求。「待確認」的項目不要自行定案。兩者有差異時，以本文件註記的現行程式為重現基準，而不是用舊草稿覆蓋。

## 一、角色設計

- **已確認：**力力是 ACS-R 既有哈士奇 NPC 的玩家職業版，不是把原 NPC 的待機圖直接當戰鬥素材。玩家職業名稱「力力・時序行者」，代號 `chrono_walker_1`。未確認身世、轉職任務、解鎖劇情或背景年表，請不要補寫成官方設定。
- **定位：**會走位的近戰角色，靠短距離爪擊維持節奏，透過地面刻度、會折返的懷錶光刃和第三拍時波，選擇留在怪群附近或拉出下一段輸出空間。鳴刻用魔法威力，並非全職業都只吃近戰。武器普攻仍走原遊戲；踏步出爪是固定的職業招式。擁有救世劍仍有理由出爪，月斬要等冷卻。
- **已確認：**三合一是同一職業、同一棵樹，刻痕／飛輪／共鳴各自可玩也可混搭。50 點共享，固定出爪加任選三格；每主枝終端二選一，不把三枝鎖成三職業，也不讓一個配置吃滿所有分支。刻痕靠引怪回原位、飛輪靠走位拉回程、共鳴靠在感應範圍維持三拍，差異是操作，不只是換顏色。
- **已確認：**初創沙色短巾、藏青短背心、斜揹帶與黃銅懷錶；保留圓短輪廓、深藍毛、奶白臉頰胸毛、藍眼、尖耳、捲尾。以諾亞的柔和像素陰影和遊戲內比例為參照，不把輪廓、臉型或服裝都改成另一隻角色。常態的愛心形來自眼周白毛輪廓，不另貼愛心；變身走白色閃電眉和亮藍虹膜、不畫眼線、不做怒臉。進階外套尾根應由後襟開衩露出，不穿布面。
- **已確認的取捨：**不做三個互斥的一轉流派，保留混搭；不新增「救世劍」裝備品或改舊劍面板，而以劍類外觀替換保留裝備系統；保留徒手；不把覺醒做成第四個常態或獨立武器開關；月斬不用全場停時、360° 或兩拍各算一次攻擊，保留背後空檔和橫掃爪的近身用途。曾試過直接轉成諾亞畫風及用眼線做銳利眼神，因初稿輪廓漂移和眼神不符合稿件而放棄。早期爪勁圖案像廚師帽，改為厚拳爪加短金線。原型曾強制給月斬及使用暫存爪勁節點位置，完整版改成主動學與裝配，保留舊配點遷移。
- **參考所扮演的角色：**諾亞是美術比照，不繼承其種族、被動或解鎖規則；劍士比照裝備與近戰架構，跆拳少年比照近身自動技與範圍識讀，既有二轉和進階職業用於樹與原生系統規格對照。月斬參考《DMC5》維吉爾「虛無刀界」的預告與延後合斬節奏，不重製原作技能、圖像或聲音。
- **現行／暫定：**創角直接可選，底值 HP 130／速度 150／護甲 1，`tier: extended`、`scaling: melee`，仍受原生屬性和裝備影響；畫面實戰 HP 133 不是職業底值改成 133。正式解鎖條件、進階名稱和 PvE 數值未拍板。

## 二、技能、被動、天賦與數值

以下是**這個分支的首測值**。秒數是未經裝備、卡片和共享加速修正的基礎秒數；距離是世界單位，不等於縮放後螢幕像素。程式真值見[招式](../ro-survivors-frontend-2026-12-02/standalone-chrono-walker.js)、[戰鬥](../ro-survivors-frontend-2026-12-02/standalone-chrono-combat.js)、[天賦](../ro-survivors-frontend-2026-12-02/standalone-chrono-talents.js)。

| 招式／ID | 啟用及基礎效果 | 基礎週期／局內可強化方面 |
|---|---|---|
| 踏步出爪 `chrono_paw` | 固定第 1 格。正面 90°／60，查視線，結算時優先打最近一名，無人時依下方移動容許規則判定，僅一次 100% 近戰；可留刻及吃各自定刻圈的條件加成。 | 冷卻 0.9 秒；起手後 0.2 秒結算。傷害／冷卻／距離。 |
| 月半月半斬 `chrono_moon` | 學習並裝配，必須實際持單／雙手劍。正面 240°／220（44 × 5，不含劍尾），留背後 120°。第一拍只對普通敵人減速 35%，0.4 秒後以第一拍的原點和方向重查目標，每隻一次 135% 近戰。頭目與菁英不吃首拍減速，能中第二拍。 | 冷卻 6 秒，起手到第一拍 0.2 秒；第二拍 0.6 秒。傷害／冷卻／範圍。 |
| 橫掃爪 `chrono_sweep` | 正面 180°／88，立即對範圍各打一發 85% 近戰；三道亮紋不是三次命中；開弧最多 200°。 | 4 秒；傷害／冷卻／範圍。 |
| 護時步 `chrono_guard` | 70 內可見頭目或至少 3 名可見敵人時自動觸發，20% 自身減傷，1 秒；不移位、無無敵。穩息最多 1.4 秒。 | 8 秒；冷卻／持續時間。 |
| 定刻 `chrono_field` | 裝配後出爪在腳下留刻；0.4 秒成形，未消耗且未到期不覆蓋。以印記到敵人中心的距離判定，需視線暢通。普通怪 22、菁英 35、頭目依碰撞半徑加 16（最低 45、最高 60）觸發。出爪加成取圈半徑和觸發距離兩者較大值。基礎半徑 52、持續 2 秒、非頭目 −20% 移速；逗留只讓普通怪在最初 0.5 秒改為 −35%。頭目可觸發而不受緩速，圈本身無傷害。同時最多一印一圈，不會疊圈。 | 4 秒，整錶滿級降至 3.25 秒基礎；冷卻／範圍。 |
| 擺針 `chrono_wheel` | 視線內 160 找最近敵人，投出一道光刃。去程 150／速度 360／帶寬 16，最多 3 隻；折返追力力當前位置，速度 460／帶寬 22／最多 4 隻；相同目標每段最多一次。回程碰牆、接近 12 或超過 1.4 秒消失；去程撞牆則折返，不穿牆。去／回傷害 50%／100% 近戰。 | 3.2 秒，擺頻滿級基礎 2.75 秒；同時只允許一道；傷害／冷卻／範圍（去回程帶寬）。 |
| 鳴刻 `chrono_chime` | 感應半徑取 120 和實際音波半徑較大者，視線內有敵即每 1 秒蓄一拍，怪多不加速。三拍後若音波內（基礎半徑 90）有可中敵，於力力當下位置各打一次 110% 魔法。滿拍但範圍內沒敵會等，不空放。離開感應後丟未完成的進度，寬限 1 秒後逐秒掉拍。單頭目可蓄；正拍、定音、餘韻按天賦條件處理。 | 無獨立冷卻（滿調律 0.75 秒／拍）；強化傷害／範圍，不用冷卻卡加速蓄拍。 |

**近戰動作銜接**　踏步出爪、月半月半斬與橫掃爪共用角色動作，分別鎖定 500、1000、350 毫秒。動作期間各技能照常倒數。就緒的招式保留等待時間，動作結束時先讓等待最久的技能重新瞄準；同時就緒則依原生更新順序。等待期間不消耗施放次數，也不進入找不到目標的 0.15 秒重試。新一擊仍須滿足原生施放條件。爪擊連接月斬時會先還原持劍圖。定刻、護時步、擺針與鳴刻不受此等待規則限制。

**踏步出爪的移動判定**　起手時記下位置、朝向、受距離卡強化後的扇區與最近目標。0.2 秒後仍先以當前位置、起手朝向找最近的有效敵人。若找不到，且力力位移不超過起手／結算兩次容許位移的較大值，才回查原目標。容許位移是原生名義移速 × 0.2 秒 × 1.15，限制在 30～65 單位。原生名義移速納入職業底值、世界速度係數 1.3、面板移速、加速、減速和相關狀態。起手與結算取較大值，避免短起手期間加速效果開始或到期造成漏擊。牠必須仍在原扇區內、存活、未隱藏、未移除，且起手點和結算點均有視線。這不增加起手距離。留刻與傷害來源仍以結算位置為準。

技能從局內 Lv1 開始。註冊值 maxLevel 8 並非局內抽卡硬上限。每次依原生卡池強化一項，依稀有度可出現複合卡。普通單項卡基準為傷害 +20%、冷卻加速 +6%、距離或範圍 +12%、持續時間 +25%，沿用原生上限及遞減。距離只放大出爪半徑；範圍作用於扇面半徑、定刻圈、飛刃帶寬或音波半徑，保留原本的角度、觸發距離和命中次數規則。護時步時長為 (1 + 0.1 × 穩息) × (1 + 持續加成)，減傷固定 20%。

三主枝層門檻依次 **0/5/10/15/20** 點，須較早層有效點數和指定前置滿級，尾層同枝二選一；底座無層點數門檻，但仍有滿級前置。**42 個配點節點，另有固定出爪**。新增五個劍系節點沿用既有招式圖示。下表的 r 是節點等級，0 表示未學、無該加成；公式逐級套用而非累乘。除劍系新增節點外，本表的 key 同時是 `chrono_<key>.png` 後綴。

| 枝／層 | 天賦（key，最高等級） | 指定前置／逐級效果（現行） |
|---|---|---|
| 刻痕 1 | 留刻 `mark` 5 | 無；成形後保留 1.8/2.05/2.30/2.55/2.80 秒，需裝定刻。 |
| 刻痕 1 | 爪尖 `tip` 3 | 無；出爪 +4/8/12%。 |
| 刻痕 2 | 定刻 `field` 1 | 留刻；習得招式。 |
| 刻痕 2 | 展刻 `field_area` 4 | 定刻；圈半徑 +8/16/24/32%，不加印記觸發半徑。 |
| 刻痕 3 | 刻鋒 `edge` 5 | 定刻；圈內有效出爪目標 +5% × r，包括頭目。 |
| 刻痕 3 | 整錶 `field_cd` 3 | 定刻；基礎冷卻 −0.25/0.50/0.75 秒。 |
| 刻痕 4 | 重刻 `heavy` 5 | 刻鋒＋定刻；每圈首次有效爪擊 +6% × r，不追加一擊。 |
| 刻痕 4 | 延拍 `field_life` 3 | 整錶＋定刻；圈持續 +0.2/0.4/0.6 秒。 |
| 刻痕 5 | 追印 `hunt` 1 | 重刻＋定刻；每圈首次有效打到菁英／頭目 +30%，與重刻獨立，可同擊。 |
| 刻痕 5 | 逗留 `linger` 1 | 延拍＋定刻；最初 0.5 秒普通怪 −35%，不延長圈。 |
| 飛輪 1 | 量程 `reach` 5 | 無；去程距離 +5% × r。 |
| 飛輪 1 | 抽身 `stride` 3 | 無；移速 +1/2/3 個百分點。 |
| 飛輪 2 | 擺針 `wheel` 1 | 量程；習得招式。 |
| 飛輪 2 | 回弧 `wheel_width` 4 | 擺針；回程寬 +10/20/30/40%。 |
| 飛輪 3 | 回鋒 `wheel_damage` 5 | 擺針；回程倍率增加 6 × r 個百分點（106%–130%）。 |
| 飛輪 3 | 擺頻 `wheel_cd` 3 | 擺針；基礎冷卻 −0.15/0.30/0.45 秒。 |
| 飛輪 4 | 引線 `wheel_turn` 5 | 回鋒＋擺針；回程最大轉速基值 3π rad/s，加 8% × r，不加速飛行。 |
| 飛輪 4 | 穿弧 `wheel_pierce` 3 | 擺頻＋擺針；回程上限另加 1/2/3 名不同敵人。 |
| 飛輪 5 | 逆斬 `wheel_first` 1 | 引線＋擺針；單道回程第一次命中 ×1.25。 |
| 飛輪 5 | 弦月 `wheel_crescent` 1 | 穿弧＋擺針；在回弧後乘寬度 ×1.20。 |
| 共鳴 1 | 調律 `pace` 5 | 無；每拍 −0.05 秒 × r。 |
| 共鳴 1 | 凝神 `focus` 3 | 無；魔法威力的加成 +2/4/6 個百分點。 |
| 共鳴 2 | 鳴刻 `chime` 1 | 調律；習得招式。 |
| 共鳴 2 | 擴鳴 `chime_area` 4 | 鳴刻；音波半徑 +6/12/18/24%，不加感應範圍。 |
| 共鳴 3 | 重音 `chime_damage` 5 | 鳴刻；音波倍率增加 7 × r 個百分點（117%–145%）。 |
| 共鳴 3 | 餘韻 `undertone` 3 | 鳴刻；普通受擊怪的輸出 −3/6/9%，1.5 秒不疊加；與原生虛弱取較強者。 |
| 共鳴 4 | 延息 `chime_grace` 5 | 重音＋鳴刻；首拍掉落前寬限 +0.2 秒 × r。 |
| 共鳴 4 | 回音壁 `chime_debuff` 3 | 餘韻＋鳴刻；餘韻 +0.2/0.4/0.6 秒。 |
| 共鳴 5 | 正拍 `chime_single` 1 | 延息＋鳴刻；該次時波僅命中一名時 ×1.25。 |
| 共鳴 5 | 定音 `chime_guard` 1 | 回音壁＋鳴刻；成功放波後自己減傷 10%，1 秒；護時步及定音取較強，不合成 30%。 |
| 底座 1 | 爪勁 `paw_might` 5 | 無；近戰威力的加成 +2 × r 個百分點，並非只加出爪。 |
| 底座 1 | 輕步 `light` 5 | 無；移速 +1 × r 個百分點，和抽身加在同一乘數。 |
| 底座 1 | 月半月半斬 `moon` 1 | 無天賦前置；需劍才可出戰。 |
| 底座 2 | 橫掃爪 `sweep` 1 | 爪勁；習得招式。 |
| 底座 2 | 護時步 `guard` 1 | 輕步；習得招式。 |
| 底座 3 | 開弧 `sweep_arc` 4 | 橫掃爪；總角 +5/10/15/20°，左右均分。 |
| 底座 3 | 穩息 `guard_time` 4 | 護時步；持續 +0.1/0.2/0.3/0.4 秒。 |
| 底座 4 | 破甲爪 `sword_paw` 5 | 月斬＋爪勁；出爪對菁英和頭目 +4% × r，與爪尖相加，不改防禦。 |
| 底座 4 | 裂風 `sword_sweep` 5 | 月斬＋橫掃爪；橫掃爪傷害 +4% × r。 |
| 底座 4 | 守劍 `sword_guard` 4 | 月斬＋護時步；護時步基礎冷卻 −0.25 × r 秒。 |
| 底座 5 | 破月 `sword_moon` 5 | 破甲爪；月斬第二拍對菁英和頭目 +4% × r。 |
| 底座 5 | 迴爪 `sword_flow` 4 | 裂風；橫掃爪基礎冷卻 −0.15 × r 秒。 |

底座第四、五層只在持單手劍或雙手劍且出戰欄裝配可用月斬時生效。舊節點 ID、前置和四格限制不變。以下公式列基礎值，另套用上述天賦。


**傷害與冷卻除錯。** 近戰參考基底是 36，不等於角色面板 ATK 或最終扣血。設 `P=this.power(game)`、`M=1+this.mod(game).dmg`。送進 `game.damageEnemy` 的值：出爪 `36×M×(1+B)`；橫掃 `30.6×M`；月斬二拍 `48.6×M`；擺針 `36×M×[去程 .50 或回程 (1+.06×回鋒)]`，逆斬條件另乘 1.25；鳴刻 `36×M×(1.10+.07×重音)×[符合正拍 1.25，否則 1]`。出爪 B = 爪尖 .04×r，符合圈內及視線才加刻鋒 .05×r，再視各自未消耗標記加重刻 .06×r、追印 .30。沒有額外一擊。鳴刻的 `P` 走 `powerMagic × skillMagic`，其餘傷害招走 `powerMelee × skillMelee`，`area` 標籤再吃 `1+areaSkillDmg`；物／魔面板由原生 ATK/MATK、屬性與裝備進入。職業沒有自訂另一套 STR/INT 換算。裝備劍仍會依原生系統影響面板，外觀不另給固定攻擊。

**強化修訂。** 原生 M 已含 P，所有攻擊只套用一次威力。爪勁、凝神和卡片提供的威力都隨原生公式結算。命中資料沿用原生 mod.hit。最終扣血還有隨機 0.9–1.1、原生增減傷、屬性、暴擊、頭目規則與四捨五入等，不能拿面板倍率直接對浮字。冷卻重用原生 `finalCooldown`（基礎秒數 ÷〔1＋非負有效加速〕再套原生例外），有起手的招式另外保留起手時間；鳴刻獨立走時間進度。補助卡／回聲不能改寫招式的一次命中或固定槽數。未核准對王傷害、清怪速度、混搭強度。

**救世劍。** `isChronoSword` 只認原生 `검`／`양손검`，不是靠武器名稱。測試開局使用原有單手劍 1101，另有既有裝備 2301；沒有新道具 ID。裝不同合法的劍也只換成同一柄普通救世劍外觀；戰鬥普通劍擊仍為原生武器攻擊。爪招播放徒手圖集並在動作解鎖或死亡復原；月斬持劍用專門動作、鎖面向，不讓其他原生姿勢蓋掉。卸劍仍可出爪；月斬不可在出戰配置生效。非劍、單雙手、空手和換裝用實際 `wtype` 測，不要自行新增第二件劍。

**救世劍回歸測試。** 以同一份已學月斬的技能欄依序切換單手劍、雙手劍、短劍、徒手、單手劍。未附魔時原生普攻對應 `atk_sword`、`atk_twohand`、`atk_dagger`、`atk_fist`、`atk_sword`（靜態核對 bundle）。只有兩種劍使用持劍圖並允許月斬。未重選技能時，換回劍可再次使用原欄位的月斬。
兩種劍均以模擬巴風特卡面板、爪勁 2 級及普通傷害／範圍強化各一份驗證。半徑為基礎的 1.32 倍，第二拍對同一目標只送出一次命中資料，送入傷害函式的值為 48.6 × 1.04 × 1.2。尚未以實際背包插卡、附魔或最終扣血驗證。

## 三、美術、動畫與素材

以下路徑以 repo 根目錄為準。為縮短清單，本節用 `G` 代指 **`ro-survivors-frontend-2026-12-02`**；完整逐檔名稱另附第十節，不能把 `G` 當實際資料夾。

| 路徑／規格 | 用途、對應 |
|---|---|
| `G/assets/sprites/npc_lili.{json,png}`（原專案） | 既有 NPC 的外觀來源，15 格待機、4 組序列供八向使用，沒有玩家走／打／坐。不要拿它替換玩家圖集。 |
| `G/assets/parts/body_chrono_walker_1_m.{json,png,pal.png}` | 一轉徒手。JSON 定義 frame 裁格、pivot 與 action；圖集 PNG 取像素；`.pal.png` 是原生色票資料，不是合好的角色畫面。 |
| `G/assets/parts/body_chrono_walker_1_sword_m.{json,png,pal.png}` | 一轉普通救世劍。劍和人物畫在同張 body 圖，武器不得再程式疊一層。跟徒手共享動作名、採相容腳底位置；武器讓某些畫格較寬，不能拿完整身體 bounding box 推頭中線。 |
| `G/assets/icons/chrono_<key>.png` | 32 × 32 技能／天賦圖。四表中除三個習得欄位 `moon`、`sweep`、`guard` 和三支主技 `field`、`wheel`、`chime` 仍各自同名外，其他照 key。固定 `chrono_paw.png` 同時用於職業與起始招式。金框深藍底，爪技奶白／珊瑚、刻度青、飛輪金銅、共鳴紫與金。完整 38 個檔名見第十節。 |
| `G/assets/fxtex/chrono_hit_fx.png` | 踏步出爪命中點偏上 15；24 × 24 格、2 幀／100 ms，另由 Graphics 畫爪擊。 |
| `G/assets/fxtex/chrono_field_fx.png` | 定刻開圈，以刻印地點為中心；128 × 80 格、8 欄，程式從 index 18 播 30 格，半徑依比例縮放。前 18 格的琥珀印記 cue 在圖集中但現行印記由 Graphics 畫。 |
| `G/assets/fxtex/chrono_guard_fx.png` | 護時步，64 × 56 格、5 欄、20 格；跟著角色並使用實際增益時長。 |
| `G/assets/fxtex/chrono_wheel_fx.png` | 擺針飛刃，48 × 48 格，每列 16 方向，第二列回程；中心跟隨飛刃。 |
| `G/assets/fxtex/chrono_turn_fx.png` | 擺針折返点，32 × 32 格、7 格／350 ms。 |
| `G/assets/fxtex/chrono_beats_fx.png` | 32 × 16 格，4 格對應零到三拍，畫在玩家腳點上方 76。 |
| `G/assets/fxtex/chrono_wave_fx.png` | 鳴刻時波，208 × 100 格、5 欄 15 格／750 ms，另有程式圓形範圍，位置取放波當下。 |
| `G/assets/manifest.json` | 將 body／icon／FX 分類註冊給原有載入器；不能只複製檔案不註冊。 |

**動作。** 兩套 JSON 各有 240 個 atlas frame 定義，`frames[i]=[x,y,w,h,ox,oy]`；`actions[action].dirs[dir]` 以索引和偏移拿畫格，粒度為 `delay` 毫秒。原生 `yl(x,y)` 先套相機 yaw 再算八方向；不要把八方向誤認成紙上固定方位或用水平鏡像取代所有方向。

| 動作 | 每個方向格數／幀延遲 | 方向與播放 |
|---|---|---|
| `idle`, `walk`, `sit` | 3/100、8/95、3/100 ms | 都是真八向，不同方向各自序列；移動／待機循環交給引擎。 |
| `pickup`, `ready`, `cast` | 3、6、6 格，各 100 ms | 八欄配四套方向序列；走原生姿勢或施法用途。 |
| `attack`, `attack2`, `attack3` | 5、9、8 格，各 100 ms | 八欄配四套方向序列；出爪第三格命中，招式播放一次。勿把四組原畫宣稱已補齊真八向。 |
| `hurt`, `freeze`, `freeze2`, `dead` | 3、1、1、1 格，各 100 ms | 四套方向序列；各交給既有受擊／凍結／死亡狀態。未逐步在遊戲測完。 |
| `chrono_moon_cast`（持劍限定） | 10 格 × 100 ms | 由持劍 `attack2` 派生，只重複第 5 格一次。原攻擊第 3 與第 6 格有刀光；衍生第 3／7 格相距 0.4 秒，原 `attack2` 不改。 |

**布置與渲染。** `nJ` 把 body 結果交給現有 sprite compositor；武器態不另取 weapon 層，角色自帶臉，不疊玩家頭髮／一般頭層。畫格以腳點、圖集 pivot 和動作偏移擺放。月斬、橫掃爪的弧光是程式 `Graphics`，以命中幾何為準，不是動畫像素碰撞；定刻、鳴刻和擺針有上表的地面或 sprite 效果。FX 預算及緩存走原生 `fxRoom`、`addFx`，預算不足可以少特效，不能影響命中。HUD 用 `jC` 96 × 96 canvas，`chronoPortraitBody` 固定從徒手正臉取耳尖到下巴；圓框和其他職業頭像不搬。沒有獨立的頭像 PNG 依賴。

**待修／未用。** 一轉未發現阻擋出戰的 atlas 問題；斜向攻擊共用序列、手機／縮放下兩拍閱讀性及單次特效辨識仍待驗。進階大衣避尾巴穿模是設計要求，不代表已驗收遊戲內素材。[設計定稿對照](chrono-walker-evidence/06-approved-character-design.jpg)由左到右為初創、二轉、進階二轉及技能變身（不是第四職業）。另有在 [素材試作分支的固定版本 9292dba](https://github.com/AdultCornSoup/ACS-R/tree/9292dba87a284d062123980292211a53e5eb253c/ro-survivors-frontend-2026-12-02/assets/parts) 可見 `body_chrono_walker_2_m.{json,png,pal.png}`、`body_chrono_walker_2_sword_m.{json,png,pal.png}`，和[素材產生腳本](https://github.com/AdultCornSoup/ACS-R/blob/9292dba87a284d062123980292211a53e5eb253c/scripts/build-chrono-walker-sprites.py)，是二轉素材草稿、**沒有接進一轉基準**，也不要整枝合併以取素材。原始試作來源以 [76fe528](https://github.com/AdultCornSoup/ACS-R/commit/76fe5281a92ab1260c3ebd053ca28f72a0415cbf) 開頭的版本定位，現行一轉有單獨改月斬 JSON。一般／覺醒救世劍原設計是一柄藍晶星空刀身、星形護手，平時短羽翼、覺醒展翼；覺醒武器概念不等於已完成可用的戰鬥圖集。GIF、分格排圖及舊稿是審稿產物，不是 runtime 檔案。

## 四、程式實作與維護

| 路徑（G 同上） | 責任及搜尋錨點 |
|---|---|
| `G/standalone-chrono-talents.js` | `CHRONO_JOB`、`CHRONO_KEYS`、`CHRONO_TREES`、`registerChronoTalents`；ID `chrono_walker_1.<branch>.<key>`，枝 0 刻痕／1 飛輪／2 共鳴／3 共用。正式角色保留 `talents` map、`chronoSlots` 自選三格陣列（不含固定爪）；`chronoAvailable` 檢查已學和武器，`chronoLoadout` 去重、過濾後插入固定爪；`chronoTalentEntries` 把舊 `.0.paw_might` 合併到 `.3.paw_might`；原生配點及重置流程仍負責寫存檔與前置驗證。 |
| `G/standalone-chrono-walker.js` | `registerChronoSkills` 註冊出爪／月斬／橫掃，`inChronoSector`、`sectorTargets`、`chronoSlowFactor`、`chronoBody`，以及抓取第一拍原點、朝向和排程第二拍的時序；`chronoPose` 保存固定方向與可恢復圖層。 |
| `G/standalone-chrono-combat.js` | `registerChronoOthers`、`tickChronoCombat`、`chronoLeaveMark`、`chronoPawBonus`、`chronoFieldSlow`、`chronoOutgoing`、`clearChronoCombat`、`chronoCombatFx`。WeakMap 以 Game／敵人實例記錄印、圈、飛刃及拍數，不寫角色存檔。 `loadout.chronoRanks` 是當局快照。 |
| `G/build/main-B5fPZH1M.js` | `registerChronoSkills(we, ActiveWeapon`、`Ao(character, item)`、`rC` 初始裝備、`yg` 戰鬥 loadout 與屬性、`mountChronoLoadout` 插職業面板、`chronoTalentEntries` 正規化、`freshChoices` 避免局內補新招、`tickChronoCombat` 加進 update、`clearCombatFx` 結算清除、移速最小係數、`chronoOutgoing`、`chronoToneGuard` 與 `function jC(a,e)`。 |
| `G/build/soul_linker-JI7_ZzFw.js` | 職業註冊、技能池 `CHRONO_SKILLS`、`nJ` `chronoBody(wtype)`／`chronoPawBody`／`chronoPortraitBody`、`chronoPose` 生命週期、`talentRowRequirement` 及 50 點上限。維持原有 `ActiveWeapon`、原生族系與相機方向。 |
| `scripts/custom-bundle-patches.json` | 來源補丁表，搜尋 `chrono-first-*`、`chrono-full-*`、`chrono-hud-face-framing`。每個 patch 的 `find`、`replace`、`marker` 必須彼此一致；一律跑檢查和重放測試，不靠固定行號。 |
| `tests/standalone-chrono-walker.test.mjs` | 靜態素材與天賦校驗、幾何、驗傷、站位、延時、擺針、鳴刻、護時步等快速回歸。 |
| `tests/chrono-walker-browser.mjs` | Chromium 真引擎簡短整合測試；以本機訪客、新上下文和測試掛鉤取得足夠點數及固定目標，不是戰力測速。 |
| `docs/chrono-walker-first-playable.md`、本文件、`docs/chrono-walker-evidence/*` | 既有快速試玩、完整交接和實際驗收圖。素材與 manifest 檔名見上節及第十節。 |

相依順序：**manifest+body/FX → 既有 compositor／registry → 天賦與角色存檔 → `yg` 將合法出戰槽及 stats 組成快照 →單人 Game 的原生 update，力力只掛專屬處理 → 原生 `damageEnemy`／增益／UI → 結算清理**。`chronoRun` 以職業 ID 並排除 coop、PvP、公會戰；這條 guard 不是通過所有可能的單機模式的聲明。

**Bundle 安全作法。** 這個分支提交的是可執行的既有壓縮 bundle，而非從完整上游未壓縮源碼重編。新增規則優先寫 `standalone-chrono-*.js`；小型接線同步更新 JSON patch 與兩個 bundle。版本升級 bundle 檔名可能變，錨點漂移或命中多處要停止查差異；勿全文取代同名短變數或沿用舊行號。重放必須可重複執行且第二次無變更；不要把 blob mismatch、重放失敗或全測未跑當成可發布。用 `npm run check:light` 檢查部署完整性（完整 checkout），避免拿缺資產的 sparse checkout 得到假失敗。兩個 minified bundle、武器資格、存檔正規化、通用減速與傷害路徑都影響其他職業，不能因改一個職業就刪全域分支。

**建置與部署。** 建議 Node 24（現行 CI）、Python 3、完整 Git checkout。遊戲輸出已在 repo，通常不必另行編譯；`serve_local.py` 啟動離線原版入口。見 [README「參與開發」](../README.md#參與開發)、[`pages.yml`](../.github/workflows/pages.yml)、`scripts/stage-pages.mjs`／`scripts/precache.py`。Service Worker 快取值由 local server／部署時計算，不提交寫死版本；不直接用 `file://` 啟動。交接分支**未發布到 GitHub Pages**；若之後獲准公開，先確認此 fork 真正的開發目標分支及 PR 政策（README 的上游流程是 `dev`），先審查與 CI，不直接用主站測原型，不自行啟動發布。

## 五、開發進度與驗收矩陣

「通過」只限括號所述的測試，不表示下方未驗證情境也通過。

| 功能 | 狀態／驗證層級 | 位置與剩餘工作 |
|---|---|---|
| 創角、讀檔、基礎屬性和職業入口 | ✅ 測試版訪客創角實走，可載入 | main／soul_linker；正式解鎖另外確認。 |
| 一轉持劍／空手、救世劍裝備規則 | ✅ 單雙手圖層選擇、非劍資格、卸劍仍可出爪測過 | `nJ`、`Ao`、兩套 body；尚需長局與更多裝備外觀組合。 |
| 50 點、三枝與共用底座、同枝終端互斥 | ✅ 上限、前置、阻退、終端二選一、逐節點素材皆有檢查 | `CHRONO_TREES`、`PE`、`talentRowRequirement`；未逐一人工點遍所有等級。 |
| 固定出爪＋三候選、保存與重開 | ✅ 面板點選、滿欄拒絕、出戰技能驗證 | `mountChronoLoadout`、`chronoLoadout`；另測跨裝置及不同客戶端。 |
| 踏步出爪／橫掃 | ✅ 腳本實際遠征觸發，出爪最近一名、橫掃正面幾何有單元驗證 | `standalone-chrono-walker.js`；待多人怪堆和畫面辨識。 |
| 月半月半斬 | ✅ 正常開局可見冷卻；固定目標對照驗證兩拍與後方不受傷 | 同上／`chrono_moon_cast`；待自然 Boss 和高怪密度。 |
| 護時步 | ✅ 三目標觸發，量到 20% 數值 | `standalone-chrono-combat.js`；實戰減傷與定音並存要另外驗。 |
| 定刻開圈／擺針／鳴刻 | ✅ 第二套裝配的實際戰鬥引擎逐招觸發；單元回歸涵蓋基本限制 | 同上；自然長局、Boss 單獨觸圈、牆邊、滿拍等敵仍需地圖驗收。 |
| 重刻／追印遇遮擋 | 已修正，隔離測試通過，尚未在自然地圖驗證 | `resolveChronoPawHit`，見第六節。 |
| 關卡結算、保存、重開清除戰鬥狀態 | ✅ 受控瀏覽器用原生結算、保存與重開通過 | `Pc`、`clearCombatFx` 與 browser test；不等於自然通關。 |
| 戰鬥左上 HUD 頭像 | ✅ 空手、單雙手像素一致，正臉位置及耳尖邊界驗過 | `jC`、`chronoPortraitBody`；手機專用 HUD／組隊列未特別驗。 |
| 局內升級、舊爪勁配點遷移、所有終端及動作狀態的完整實戰 | 🟡 對應接線、檔案程式或靜態檢查存在，但未作完整自然局實測 | `chronoTalentEntries`、`freshChoices`、`actions`；用舊存檔副本、選升級卡、覆蓋死亡等姿勢。 |
| 普隆德拉原野自然遠征與 PvE 平衡 | 🟠 正常入口、刷怪、移動實玩；只完成短開局 | 首要補自然打到波利之王並結算，再比較配點。 |
| 二轉／進階二轉／迴刻解放 | ⚪ 概念和部分二轉素材存在，一轉分支沒有可玩的系統 | 固定角色圖稿及素材試作枝；正式名稱、細節和數值待確認。 |
| 正式解鎖、PvP／組隊／公會、發布與跨裝置驗證 | ⚪ 不在一轉原型交付範圍 | 不把單人證據外推；先對齊發布條件及開發流程。 |

## 六、測試與除錯

**接手機啟動：**
```sh
git clone --branch feat/chrono-walker-first-playable https://github.com/AdultCornSoup/ACS-R.git
cd ACS-R
npm ci
npx playwright install chromium
python3 serve_local.py --no-browser --port 8765
# 打開 http://127.0.0.1:8765/ ，訪客／建立「力力・時序行者」。
```

創角後「角色 → 職業」，先花 1 點學月半月半斬，在上方裝配它，保留開局單手劍。回噴泉廣場，走到遠征隊長並交談 → 普隆德拉原野 → 出發 → 難度視窗按「前往野外」，用方向鍵走位，遊戲會自動出招。用獨立瀏覽器 profile、新訪客或存檔副本，勿測正式帳號；可在瀏覽器封鎖音訊和外部連線。初進關卡時可能需要等待場景資產，難度視窗還在並不等於入場。更換分支後如果看到舊畫面，先用新 context 或清除該 localhost origin 的快取和 Service Worker，不要清正式站資料。

**美術與動作驗收**

```sh
CHRONO_CAPTURE=test-results/chrono-visual node tests/chrono-walker-browser.mjs
```

- 可選截圖模式以 1280 × 900 測試兩套裝配。輸出 idle、mark、burst、paw、sweep、wheel、field、chime 八張 PNG。使用固定敵人及手動時間步進，暫停主畫面更新，HUD 數值不作為血量驗收依據。大頭照另檢查徒手、單手劍、雙手劍的內容與耳朵邊界。
- 徒手與持劍各 240 幀，13 組共用動作的八方向幀序與時間一致。另有持劍限定的月斬。逐方向抽看站立、行走、坐姿、受傷、倒地及攻擊代表幀。持劍圖集的站立 3 幀、行走 7 幀和坐姿 1 幀清除共 59 個游離像素，保留原色票、錨點、攻擊及劍光。
- 手機尺寸、實際連續播放的流暢度及怪群密集時的可讀性仍需另驗。

**新訪客死亡與重載驗收**

遊戲基準 `9180818` 已通過。兩場起始 HP 均為 133／133，Job 1，六項素質均為 1，未分配起始素質點。

```sh
CHRONO_LIFECYCLE=1 node tests/chrono-walker-browser.mjs
```

在獨立 Chromium 訪客環境以介面創角、點選月半月半斬並裝配，不注入等級或額外天賦。測試掛鉤直接開啟創角、天賦面板與普隆德拉遠征。首次進場以原生 hurtPlayer 給予致命傷，推進死亡倒數並等待結算畫面。重載網頁後從存檔讀取同一角色再次進場，比對角色 ID、Job 等級、素質、天賦、選用欄位及武器識別碼，兩場都須滿血起步且只有出爪和月斬。未涵蓋城鎮步行、自然戰死、戰利品入庫或完整頭目戰。

**已重跑並通過（以遊戲基準 df73f27 為準）：**
```sh
node --test tests/standalone-chrono-walker.test.mjs tests/custom-bundle-patches.test.mjs \
  tests/standalone-classes.test.mjs tests/battle-controls.test.mjs tests/save-slots.test.mjs \
  tests/custom-assets.test.mjs tests/standalone-wiki.test.mjs
node scripts/apply-custom-patches.mjs --check
node tests/chrono-walker-browser.mjs
# 若系統已有相容 Chromium：CHROME_PATH=/path/to/chromium node tests/chrono-walker-browser.mjs
```

- 上述 Node 子集 **52 通過、0 失敗**，完整專案測試、部署未在本次交接宣稱跑完。`--check` **143 個 marker 通過**；重放、冪等與找不到錨點時拒絕寫入也有測試通過。
- 瀏覽器跑完兩套裝配：出爪／月斬／橫掃／護時步各觸發 1 次；另一次跑出定刻／擺針／鳴刻各觸發 1 次，固定爪格保留，結算到重開驗證通過。月斬固定目標第一拍只慢、第二拍才掉血，正後面不掉血。瀏覽器測試種入 Job Lv50、關掉自然刷怪及怪物移動、手動喚起結算，因此這是**實際引擎整合驗證，不是自然全局平衡資料**。頭像在同一腳本比對空手、單劍和雙手劍 canvas，圖一致且耳尖未出界。
- 一般流程另實玩普隆德拉短局，實際移動、自然刷怪、擊倒至少 2 隻，在首版實況看見月斬冷卻；未自然打到波利之王。正常與固定目標各組圖不要混當同一局：
  [創角](chrono-walker-evidence/01-creation.jpg)、
  [職業裝配](chrono-walker-evidence/02-loadout.jpg)、
  [自然遠征](chrono-walker-evidence/03-normal-expedition.jpg)、
  [第一拍](chrono-walker-evidence/04-moon-first-beat.jpg)、
  [第二拍](chrono-walker-evidence/05-moon-second-beat.jpg)。這些是頭像修正前的實拍；不是「修後」對照圖。修後證據是測試和 commit，不必依賴舊聊天。
- 先前環境的 Chromium 下載曾遇到 403、系統啟動器缺實際程式；改用相容 Chromium executable 再透過 `CHROME_PATH` 指定。本次重跑在隔離目錄使用 `@sparticuz/chromium@131.0.1` 作為備援，這不是 repo 的必裝依賴，優先用正常 Playwright 安裝。不提交 npm cache、`node_modules`、瀏覽器、profile 或存檔。

**頭像問題（已修）：**使用者從左上 HUD 發現顯示不對，查到圓框位置沒有偏，原本取全身圖的框跨過耳尖。改用同一徒手正臉，固定比例和上方餘白，避免持劍 frame 寬度影響；修正見 [df73f27](https://github.com/AdultCornSoup/ACS-R/commit/df73f27ed353105ae29e63c43bad57a384f7e140)。若再回報頭像，先分辨是戰鬥 HUD、創角 preview 或其他面板，不要再改全域圓框。

**定刻牆邊判定（隔離測試通過）。** 出爪結算前先確認定刻圈中心到目標的視線、有效時間與範圍。力力看得到但圈中心被擋時，只結算一般爪擊及爪尖，不消耗重刻、追印。符合資格時，先保存原圈與兩項首次加成資格，實際扣血或擊殺後才各自消耗。零傷害保留加成，普通怪只會消耗重刻。單一頭目能觸發印記但免疫緩速。自然地圖轉角仍待驗證。

**未過實戰驗證：**完整 Boss 關卡、Boss 免緩速時的定刻首次攻擊收益、全部天賦與原生升級卡組合、多人碰撞／位移同步、手機 UI、各張地圖的遮擋、正式解鎖／跨裝置。避免把兩分鐘測試、模型檔案存在或設計過稿當成這些場景已驗收。

## 七、GitHub 接手點、保存與歷史

- [專案](https://github.com/AdultCornSoup/ACS-R)／[獨立開發分支](https://github.com/AdultCornSoup/ACS-R/tree/feat/chrono-walker-first-playable)／[本文件最新版本](https://github.com/AdultCornSoup/ACS-R/blob/feat/chrono-walker-first-playable/docs/CHRONO_WALKER_HANDOVER.md)／[和 main 比較](https://github.com/AdultCornSoup/ACS-R/compare/main...feat/chrono-walker-first-playable)。
- **程式基準 SHA**：`df73f27ed353105ae29e63c43bad57a384f7e140`。交接提交在它後面，只增加 docs；**交接最新 SHA** 看[分支 HEAD](https://github.com/AdultCornSoup/ACS-R/commits/feat/chrono-walker-first-playable/) 或 `git ls-remote origin refs/heads/feat/chrono-walker-first-playable`（文件無法在自己的 commit 中硬編自己的 SHA）。下次開工先釘該 HEAD，再從 HEAD 開工作。
- **歷史保留**：[原型首階 9cbef77](https://github.com/AdultCornSoup/ACS-R/commit/9cbef7760dac094025573a2ee5287cc923a95773) → [完整一轉 51ca1a0](https://github.com/AdultCornSoup/ACS-R/commit/51ca1a0e6f6ed2f0bfddb80a021fd198a610aa8c) → [頭像 df73f27](https://github.com/AdultCornSoup/ACS-R/commit/df73f27ed353105ae29e63c43bad57a384f7e140) → 交接文件。快進提交，不改、不合併 main，不刪分支，不覆寫歷史。
- **PR**：交接當下沒有查到本一轉分支或素材試作分支的相關 PR，這次不開、不合，以上比較連結不是 PR。後續如要提 PR，先確認正確目標與跨分支差異，描述用繁體中文。共同祖先 `f501b06ad6ea3e1ca0a5a69e6fcbe5e33a0b5602`；不要把正式版後續改動當成已存在於這個分支。
- **只在舊工作環境的東西**：確認的戰鬥程式、補丁、運行素材、測試均已在 Git。先前兩組驗收圖和使用者拍板的角色圖補成可攜的保留副本（`docs/chrono-walker-evidence/`，共 6 張），不依賴暫存工作區。原尺寸、早期未採用的草圖、原始劍稿與討論中的 GIF／審稿排版不是一轉 runtime 依賴，本次不把整個素材庫或聊天紀錄搬入 Git；武器原稿如需做覺醒，可再向素材所有人取得。沒有存檔、密碼、Token、個人帳號或正式帳號資料列入提交。

## 八、後續開發建議（未核准變更）

1. **先重跑固定版本並自然打一場。** 開乾淨訪客，照第六節重跑測試後，以 1101、正常 1×、普隆德拉原野一路打到波利之王與正常結算。截 Boss 與結算，記技能／裝備／加點、波次、擊倒數、存活、頭目耗時。先把「能跑」和「好不好玩」分開。
2. **先修可重現正確性，再調數字。** 在牆角確認重刻／追印消耗；同時比較坡地或鏡頭轉動下扇區與畫面對齊。核對原生 `power` 被吃兩次、急速與 Boss 乘數；一次只改一個因素，以同一種裝備區分實際缺陷、刻意限制及過強組合。
3. **分開做兩套合法 50 點平衡試驗。** 相同四格（出爪、定刻、擺針、鳴刻）、同劍／地圖／難度、盡量相同卡片選擇或記錄差異。A：刻痕 留刻5 爪尖3 定刻1 展刻2 刻鋒5；飛輪 量程5 抽身3 擺針1 回弧2 回鋒5；共鳴 調律5 凝神3 鳴刻1 擴鳴2 重音5；共用 爪勁2。B：在 A 上把回鋒、重音各從 5 降至 2，加重刻5、追印1，總分 22/13/13＋2。測打王／清怪時長、有效回程次數、刻印觸發／首次加成、鳴刻滿拍未釋放比例。測試用 Job50 存檔要明標，不能假稱正常練成。
4. **驗多場景後再考慮正式轉入。** 補手機、不同幀率、空手、不同劍、長場換裝、舊存檔、其他地圖與常見原生職業回歸；驗 overlay 不壓住等級徽章、圖集不穿尾、補丁重放、存檔與 Service Worker。收到發布指示再處理正確 PR 分支。不要直接 rebase 或把素材來源枝整枝合併。
5. **二轉與進階規劃只能當參考。** 二轉暫名「刻痕行者」，青邊單肩披布與腕錶；進階二轉暫名「迴刻行者」，金刻度分尾外套。「迴刻解放」是進階主動變身，角色與已裝備的救世劍同步覺醒／恢復，徒手也可變身，劍不用另按。正式三轉名稱、前置、等級、持續時間、屬性及推出時程皆未確認；「斷秒斬」僅提案。沒有新增覺醒、二轉程式或特殊戰鬥模式。

## 九、交接原則與待使用者確認

- 保留使用者拍板的 240°／五個身寬／首拍無傷、三合一、固定爪格、救世劍原道具換外觀和定稿臉型。若要改規格先明說代價；不要把工具性測試選擇（例如開局附劍、固定目標）當成正式設計。
- 已做：一轉本機單人完整基礎架構和受控回歸。尚未做：自然通關驗收、正式平衡，或二轉與進階可玩。暫定：數值、初始裝備與正式解鎖。建議：先驗 Boss、確認遮擋、再配點比較。待使用者確認：發布目標、最終數值及進階規則。
- 不需讀私人工作環境或聊天紀錄即可重現此一轉版本；若某條舊草稿互相矛盾、且不在程式或已核准決策中，就保留為未確認，不補造。GitHub 上一轉分支現行程式優先於任何早期文字指標。

## 十、完整異動與素材逐檔索引

下表以一轉共同祖先對比遊戲基準 `df73f27`，最後附本次交接新增檔。路徑皆相對 repo 根目錄。素材檔案功能依第三節和技能表，程式檔功能依第四節。

共 61 個一轉既有異動，另 7 個本次交接文件／圖檔。

| 狀態 | 完整路徑 |
|---|---|
| 新增 | `docs/chrono-walker-first-playable.md` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_beats_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_field_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_guard_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_hit_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_turn_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_wave_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/fxtex/chrono_wheel_fx.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_area.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_damage.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_debuff.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_grace.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_guard.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_chime_single.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_edge.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_field.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_field_area.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_field_cd.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_field_life.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_focus.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_guard.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_guard_time.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_heavy.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_hunt.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_light.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_linger.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_mark.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_moon.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_pace.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_paw.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_paw_might.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_reach.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_stride.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_sweep.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_sweep_arc.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_tip.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_undertone.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_cd.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_crescent.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_damage.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_first.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_pierce.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_turn.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/icons/chrono_wheel_width.png` |
| 修改 | `ro-survivors-frontend-2026-12-02/assets/manifest.json` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_m.json` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_m.pal.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_m.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_sword_m.json` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_sword_m.pal.png` |
| 新增 | `ro-survivors-frontend-2026-12-02/assets/parts/body_chrono_walker_1_sword_m.png` |
| 修改 | `ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js` |
| 修改 | `ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js` |
| 新增 | `ro-survivors-frontend-2026-12-02/standalone-chrono-combat.js` |
| 新增 | `ro-survivors-frontend-2026-12-02/standalone-chrono-talents.js` |
| 新增 | `ro-survivors-frontend-2026-12-02/standalone-chrono-walker.js` |
| 修改 | `scripts/custom-bundle-patches.json` |
| 新增 | `tests/chrono-walker-browser.mjs` |
| 新增 | `tests/standalone-chrono-walker.test.mjs` |
| 新增 | `docs/CHRONO_WALKER_HANDOVER.md` |
| 新增 | `docs/chrono-walker-evidence/01-creation.jpg` |
| 新增 | `docs/chrono-walker-evidence/02-loadout.jpg` |
| 新增 | `docs/chrono-walker-evidence/03-normal-expedition.jpg` |
| 新增 | `docs/chrono-walker-evidence/04-moon-first-beat.jpg` |
| 新增 | `docs/chrono-walker-evidence/05-moon-second-beat.jpg` |
| 新增 | `docs/chrono-walker-evidence/06-approved-character-design.jpg` |

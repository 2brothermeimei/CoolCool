# 給 AI 的專案指引

動手前先讀對應的文件：

- **糖果王國的角色、道具、關卡**：[CANDY_KINGDOM.md](CANDY_KINGDOM.md)。改動內容時，要在同一個 PR 更新它。
- **畫或修改精靈圖、統一畫風**：[docs/plush-art-style.md](docs/plush-art-style.md)。工具在 `scripts/plush-style/`。
- **做地圖、建築、場景道具，或調整場景美術**：[docs/candy-scene-style.md](docs/candy-scene-style.md)。先交平面圖給專案擁有者確認，再建模。範例和工具在 `scripts/candy-plaza/`。
- **改介面、視窗、按鈕或手機版面**：[docs/candy-ui-style.md](docs/candy-ui-style.md)。色票、元件、手機規則和踩過的坑都在這裡。
- **做主城的新區域、城門或城外地圖**：[docs/candy-city-plan.md](docs/candy-city-plan.md)。城市格局已確認，照圖上的位置做。
- **主城中央廣場**：播放專案擁有者預先算好的 2D 圖層。不要改回 3D，不要重畫、調色或壓縮素材。規則和工具在 [CANDY_KINGDOM.md](CANDY_KINGDOM.md#主城廣場)。
- **替換或新增一般素材**：[docs/custom-assets.md](docs/custom-assets.md)。

合併到 `main` 會自動部署到正式網站，所以請開分支和 PR，由專案擁有者合併。

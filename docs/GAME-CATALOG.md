# JIUWO game catalog

The game center now exposes 30 distinct entries. Local games and pass-the-device party games run in the current browser and persist their state locally where applicable. The online room is a separate experimental real-time tic-tac-toe room; it is not advertised as a server-authoritative multiplayer platform.

## Board, card and strategy
2048, 井字棋, 四子棋, 黑白棋, UNO, 斗地主, 麻将练习桌, 中国象棋.

## Party, social and story
谁是卧底, 真心话大冒险, 海龟汤, 狼人杀, 阿瓦隆, 剧本杀, 角色养成, 随机转盘.

## Quick and casual
猜数字, 记忆翻牌, 猜拳对决, 抛硬币, 掷骰子, 速算挑战, 知识问答, 猜词游戏, 字母猜词, 扫雷, 反应力测试, 幸运老虎机, 打字挑战, 迷你数独.

## Known scope boundaries
- Local multiplayer means players share one device; it does not mean cross-device play.
- The online tic-tac-toe room uses Supabase Realtime broadcast/presence. Until authenticated room membership and server-side move validation are implemented and tested, treat it as experimental and do not use it for sensitive/private games.
- Mahjong is explicitly a practice implementation; it does not yet include every regional rule, meld, scoring/fan calculation or full table flow.


## Recent gameplay corrections
- UNO now follows the two-player draw decision: if the drawn card is playable, the player may play that exact card or pass; if it is not playable, the turn advances. +2, +4, skip and reverse correctly skip the opposing turn in this two-player implementation.
- 斗地主 AI now generates single/pair/triple, triple-with-single/pair, bomb/rocket, straights, consecutive pairs and four-with-two candidates.
- Character growth, memory-pair timeout, Connect Four draw, tic-tac-toe terminal states and 2048 no-move terminal state have dedicated regression checks.


Mobile Chromium smoke tests and the game catalog/action-wiring checks passed on the rebuild branch. The current production release was not replaced; the branch remains isolated pending the broader 380-item acceptance work.

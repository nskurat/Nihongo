/**
 * Reviewed exceptions to JMdict's `vs` tag (scripts/lib/jmdictPos.ts `takesSuru`), used by
 * scripts/mark-suru-words.ts. Keyed by the row's `word`.
 */

/**
 * Tagged `vs`, but a learner should not copy X-する: it is archaic or hardly used (交通, 箒), means
 * something else (意見する "to admonish", 左右する "to influence", すっとする "to feel refreshed"), or another phrase is the
 * normal one (自信がある, 病気になる, 留守にする).
 */
export const NOT_SURU: ReadonlySet<string> = new Set(
  `意見 交通 病気 マッチ
  原因 留守 都合
  新婚 笑顔 横目 利益 予算 一言 注 悪口 申し訳 物語 便り 仕組み 結果 恐怖 障害 損害 消防 装置 根拠 傾向
  〜施設[保育〜] 免許 バランス 印象 設備 連れ マスター 左右 感覚 トンネル
  夜行 箒 言葉遣い 分量 教養 迷信 住居 専制 娯楽 スケジュール 括弧 牧畜 概論 証
  異見 衝撃 慣れ 勧め 扱い 堤防 封建 特産 申し分 悲鳴 雫 唾 普遍 位地 ダンプ 感触 騒動 自信 嗜好 交互
  自主 ポイント ブーム 発作 慣用
  寛容 しばしば すっと そっと そうっと ぴたり ひょっと`.split(/\s+/),
);

/** Not tagged `vs` for the row's sense, though X-する is everyday Japanese. */
export const ALSO_SURU: ReadonlySet<string> = new Set(['チェック', '買い物', 'メール', 'スピーチ', '予言', '損', '堪能[する]']);

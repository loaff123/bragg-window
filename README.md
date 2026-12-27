# Bragg Window

[Try Bragg Window · 在线体验](https://loaff123.github.io/bragg-window/)

Six tungsten powder lines fit two cubic cells. The next allowed line falls near 153.53° in one and 131.17° in the other. Try **Tungsten · six lines**, switch assignments with the arrows, then load **seven lines** to see what survives.

Bragg Window enumerates ordered peak assignments under a bounded instrument zero shift. It shows how changing the lattice parameter changes the allowed shift, which peaks were skipped, and where to look next. It uses a continuous interval calculation. A 0.05° shift grid missed 99 of 320 planted off-grid assignments in the [controlled comparison](REPORT.md).

## Try it offline

Run `node cli.mjs` with Node 22.12 or newer. No installation or network access is required. The demo takes the NBS silicon reference, shifts the lines by +0.16°, removes (400) and inserts a peak at 51.8°. These edits are synthetic.

```text
Feasible assignments: 1
D | a: 5.4305099 to 5.4312609 A | zero: 0.1383132 to 0.1823292 deg
Joint witness: 5.4308854 A, 0.1601816 deg
N in peak order: 3 8 0 11 19 24 27 32 35 40 43 48
Missing N: 16 | extra angles: 51.8
```

Serve the directory with `python3 -m http.server 3077 --bind 127.0.0.1` and open [the local app](http://127.0.0.1:3077/). Use the language toggle, paste angles and choose **Find assignments**. Arrow keys on the slider change the lattice parameter. Home and End reach its limits. Scroll the table sideways on small screens. All calculations stay in the browser.

- **All JSON** saves every assignment and a representative joint point per assignment. **Current CSV** records the selected slider position through its line predictions and residuals, rounded to six decimals.
- For a **no-fit** list, any suggested changes increase the permitted gaps explicitly. Check the physical assumptions before applying them.
- The CLI accepts `--demo` or `--json` followed by `W`, `Ag`, `Si`, `shift`, `fork`, `six`, `seven`, `fail` or a UTF-8 JSON filename (16 KiB maximum). Example using the first six calculated tungsten lines:

```sh
echo '{"peaks":[40.262,58.251,73.184,86.996,100.632,114.923],"wavelength":1.540598,"tolerance":0.005,"zero":0.25,"missing":0,"extra":0}' > peaks.json
node cli.mjs --json peaks.json > report.json
node cli.mjs --verify report.json
node cli.mjs --demo seven
```

| Input | Limits |
|---|---|
| peaks | 4–24 increasing 2θ angles in degrees, 3–170 |
| wavelength | 0.4–2.5 Å |
| tolerance | 0.001–0.25° per line |
| zero | 0–1° maximum absolute shared offset |
| missing | 0–4 skipped shells through the last match, including leading gaps |
| extra | 0–2 unmatched observations, at least four matches required |

Only four ideal cubic extinction rules are searched over 2–12 Å. A unique assignment under these limits cannot establish material identity. This tool expects peak positions. It does not fit raw scans, mixtures, intensities or angle-dependent errors. The references are calculated tables. Real instrument performance remains untested.

## Reproduce

```sh
python3 -m venv .venv
PYTHON=.venv/bin/python sh tests/run.sh
# Optional browser checks on Linux with Chromium
npm ci --ignore-scripts --no-audit --no-fund
sh tests/static.sh preview/bragg-window
PYTHON=.venv/bin/python CHROMIUM=/usr/bin/chromium STATIC_ROOT=preview/bragg-window BROWSER_TESTS=1 sh tests/run.sh
```

Use a fresh output directory for the static build. The core suite needs Node and Python 3.12 with its standard library. It reruns the independent enumeration and compares regenerated results with [study.json](study.json). Timing and screenshots go to `preview/`. See [acceptance criteria](ACCEPTANCE.md), [methods and results](REPORT.md), [sources](NOTICE.md) and [MIT licence](LICENSE).

## 简体中文

钨的前六条计算峰位可以对应两种立方晶胞。简单立方预测的下一条允许线在 153.53° 附近，体心立方预测在 131.17° 附近。选择「钨 · 前六条」，用箭头切换解释，再选「钨 · 前七条」检验哪一种成立。

离线运行 `node cli.mjs` 即可复现默认案例，无需安装依赖。程序在 NBS 硅计算表上模拟 +0.16° 的共用偏移，去掉 (400) 并加入 51.8° 杂峰。输出给出金刚石型解释、缺少的 N = 16 和杂峰位置。上面的命令可直接复制，用自己的 JSON 输入、导出和复核。

在项目目录运行 `python3 -m http.server 3077 --bind 127.0.0.1`，打开[本机页面](http://127.0.0.1:3077/)，点击简体中文。输入 4–24 个递增 2θ 角度，设定波长、单峰容差、共用零点范围和漏峰、杂峰上限。拖动晶格常数滑块查看零点允许范围和逐峰残差。两组区间的端点不能任意拼接。JSON 保存全部解释和代表点，CSV 保存当前滑块位置对应的逐峰结果。输入在浏览器内处理。

在 320 组模拟零点处于网格间的输入中，0.05° 网格漏掉 99 组预设解释，连续区间法保留全部，其中 28 组仍有多解。按上面的复现命令可重跑独立 Python 穷举、基准和浏览器测试。详见[报告](REPORT.md)和[数据说明](NOTICE.md)。

只考虑四种理想立方消光规则，晶格常数范围为 2–12 Å。计算从第一条允许线开始，至少匹配四条。仅用于峰位推演与教学，不能据此鉴定材料。尚未以仪器原始扫描验证，也未建模强度、混相或随角度变化的误差。

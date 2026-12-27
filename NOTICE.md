# Data and licence notes

The code and original explanations are released under the MIT licence in LICENSE.
standards.json records numerical facts from US National Bureau of Standards publications.

- W and Ag. [NBS Monograph 25, section 16, Table 1](https://nvlpubs.nist.gov/nistpubs/Legacy/MONO/nbsmonograph25-16.pdf#page=12). Calculated Cu Kα₁ angles at 25 °C. W uses the first eight lines and Ag the first six. Wavelength 1.540598 Å.
- Si. [Archived SRM 640 certificate, page 2](https://tsapps.nist.gov/srmext/certificates/archives/640.pdf#page=2). Twelve calculated angles, 25 °C, 1.5405981 Å.

Only numbers and derived indices are included. No page images, scans, instrument files or third-party source code are bundled. Reference entries are historical teaching examples. The derived examples and benchmark modifications are synthetic. No endorsement or current metrological certification is implied.

The optional browser tests use Playwright (Apache-2.0) and axe-core (MPL-2.0). The npm lock also lists macOS-only fsevents (MIT). None is shipped to the browser.

## 中文

代码与原创说明采用 MIT 许可。峰位取自上述 NBS 历史计算表，未收录原文、图片或仪器扫描数据。改动的峰位与基准输入为模拟数据，仅用于教学。浏览器测试工具单独安装，不随网页分发。

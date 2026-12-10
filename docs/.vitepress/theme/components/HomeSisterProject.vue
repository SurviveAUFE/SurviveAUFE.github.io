<template>
  <section class="aufe-sister-section" aria-label="姊妹开源项目">
    <div class="aufe-sister-container">
      <article class="aufe-sister-card">
        <div class="aufe-sister-card__icon" aria-hidden="true">🎀</div>
        <div class="aufe-sister-card__body">
          <h2 class="aufe-sister-card__title">姊妹开源项目 · 彩带小工具（LoveACE）</h2>
          <p class="aufe-sister-card__details">
            除这份文档手册外，由安财同学 Sibuxiangx 发起开发、SurviveAUFE 团队共同参与维护的安财多端开源校园工具箱（Apache-2.0 开源协议）已支持 Android、iOS（TestFlight）与 Windows / macOS / Linux 桌面端，聚合课表与小组件、成绩与培养方案、智能排课、一卡通电费、门禁报修、劳动俱乐部与评教辅助。
          </p>
          <div class="aufe-sister-card__links">
            <a
              class="aufe-sister-card__link"
              href="https://loveace.top"
              target="_blank"
              rel="noopener noreferrer"
            >
              访问官网 loveace.top
              <span class="vpi-arrow-right aufe-sister-card__arrow" aria-hidden="true" />
            </a>
            <a
              class="aufe-sister-card__link"
              href="https://github.com/Sibuxiangx/LoveACE"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub 开源仓库
              <span class="vpi-arrow-right aufe-sister-card__arrow" aria-hidden="true" />
            </a>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.aufe-sister-section {
  position: relative;
  padding: 16px 24px 0;
}

@media (min-width: 640px) {
  .aufe-sister-section {
    padding: 16px 48px 0;
  }
}

@media (min-width: 960px) {
  .aufe-sister-section {
    padding: 16px 64px 0;
  }
}

.aufe-sister-container {
  margin: 0 auto;
  max-width: 1152px;
}

.aufe-sister-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background-color: var(--vp-c-bg-soft);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

@media (min-width: 640px) {
  .aufe-sister-card {
    flex-direction: row;
    align-items: flex-start;
    gap: 20px;
  }
}

.aufe-sister-card:hover {
  transform: translateY(-2px);
  border-color: var(--vp-c-brand-2);
  box-shadow: 0 8px 24px rgba(11, 79, 138, 0.09);
}

:global(.dark) .aufe-sister-card:hover {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
}

.aufe-sister-card__icon {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 6px;
  background-color: var(--vp-c-brand-soft);
  font-size: 24px;
  transition: background-color 0.25s;
}

.aufe-sister-card__body {
  flex: 1;
  min-width: 0;
}

.aufe-sister-card__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  color: var(--vp-c-text-1);
}

.aufe-sister-card__details {
  margin: 0;
  padding-top: 8px;
  font-size: 14px;
  font-weight: 500;
  line-height: 24px;
  color: var(--vp-c-text-2);
}

.aufe-sister-card__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  padding-top: 12px;
}

.aufe-sister-card__link {
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  font-weight: 500;
  line-height: 24px;
  color: var(--vp-c-brand-1);
  text-decoration: none;
  transition: color 0.2s ease;
}

.aufe-sister-card__link:hover {
  color: var(--vp-c-brand-2);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.aufe-sister-card__arrow {
  margin-left: 6px;
}
</style>

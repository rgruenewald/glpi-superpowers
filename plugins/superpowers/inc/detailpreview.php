<?php

if (!defined('GLPI_ROOT') || !isset($key, $escape, $detailLang)) {
    exit;
}
?>
<span class="sp-ticket-example" aria-hidden="true">
    <?php if ($key === 'worklist'): ?>
        <strong><i class="ti ti-layout-sidebar"></i> <?= $escape(__('Worklist', 'superpowers')) ?> · 3</strong>
        <span>#1041 · Outlook</span>
        <b><i class="ti ti-chevron-right"></i> #1042 · VPN</b>
        <span>#1043 · WLAN</span>
    <?php elseif ($key === 'recent'): ?>
        <strong><i class="ti ti-history"></i> <?= $escape(__('Recently opened', 'superpowers')) ?></strong>
        <span>10:24　#1042 · VPN</span>
        <span>09:15　#1041 · Outlook</span>
    <?php elseif ($key === 'queue_search'): ?>
        <b><i class="ti ti-search"></i> VPN▏</b>
        <span>#1042 · VPN</span>
        <span>#1026 · VPN / Mac</span>
    <?php elseif ($key === 'queue_tools'): ?>
        <strong><i class="ti ti-filter"></i> <?= $escape(__('Status', 'superpowers')) ?>: <?= $escape(__('Pending', 'superpowers')) ?></strong>
        <b><i class="ti ti-sort-descending"></i> <?= $escape(__('Priority', 'superpowers')) ?></b>
        <span>● #1042 · VPN</span>
    <?php elseif ($key === 'group_name'): ?>
        <strong><i class="ti ti-folder"></i> <?= $escape(__('IT Support', 'superpowers')) ?> · 19</strong>
        <span>#1042 · VPN</span><span>#1043 · WLAN</span>
    <?php elseif ($key === 'direct_actions'): ?>
        <strong><?= $escape(__('Reply', 'superpowers')) ?>　<i class="ti ti-pencil"></i>　<i class="ti ti-arrows-exchange"></i></strong>
        <span>Alex · 10:24</span>
    <?php elseif ($key === 'compact_dates'): ?>
        <strong><?= $escape(__('Reply', 'superpowers')) ?> · Alex</strong>
        <b><i class="ti ti-clock"></i> 09:15　<i class="ti ti-pencil"></i> 10:24</b>
    <?php elseif ($key === 'compact_mail'): ?>
        <strong><i class="ti ti-mail"></i> <?= $escape(__('To', 'superpowers')) ?>: Alex</strong>
        <span><?= $escape(__('Subject', 'superpowers')) ?>: VPN</span>
    <?php elseif ($key === 'logs'): ?>
        <strong>10:24 · <?= $escape(__('Status', 'superpowers')) ?></strong>
        <b><?= $escape(__('Pending', 'superpowers')) ?> → <?= $escape(__('Open', 'superpowers')) ?></b>
    <?php elseif ($key === 'agenda' || $key === 'agenda_open'): ?>
        <strong><i class="ti ti-<?= $key === 'agenda' ? 'layout-sidebar-right' : 'chevron-down' ?>"></i> <?= $escape(__('Tasks', 'superpowers')) ?> · 2</strong>
        <span>□ VPN · Alex · 14:00</span>
        <span>□ WLAN · Kim · 15:00</span>
    <?php elseif ($key === 'short_plan'): ?>
        <span><s>14:00 – 14:30</s></span>
        <b><i class="ti ti-clock"></i> 14:00 +00:30</b>
    <?php elseif ($key === 'private_task'): ?>
        <strong><?= $escape(__('Task', 'superpowers')) ?> · VPN</strong>
        <b><i class="ti ti-lock"></i> <?= $escape(__('Private')) ?> ✓</b>
    <?php elseif ($key === 'more_task'): ?>
        <strong><i class="ti ti-chevron-down"></i> <?= $escape(__('More', 'superpowers')) ?></strong>
        <span><?= $escape(__('Category', 'superpowers')) ?>: VPN</span>
        <span><?= $escape(__('Group', 'superpowers')) ?>: Support</span>
    <?php elseif ($key === 'title'): ?>
        <strong>#1042 <i class="ti ti-pencil"></i></strong>
        <b>VPN · macOS▏　↵</b>
    <?php elseif ($key === 'active_outline'): ?>
        <strong><?= $escape(__('Internal note', 'superpowers')) ?></strong>
        <span class="border border-primary rounded p-1"><?= $escape(__('VPN Test', 'superpowers')) ?>▏</span>
    <?php elseif ($key === 'knowledge'): ?>
        <strong><i class="ti ti-pointer"></i> VPN · macOS</strong>
        <b>1. <?= $escape(__('System Settings', 'superpowers')) ?><br>2. VPN → <?= $escape(__('Connect', 'superpowers')) ?></b>
    <?php elseif ($key === 'remember'): ?>
        <strong>#1042 → #1043</strong>
        <span class="d-flex gap-2 align-items-center"><i class="ti ti-layout-sidebar-right"></i> 320 px → <i class="ti ti-layout-sidebar-right"></i> 320 px</span>
    <?php endif; ?>
</span>

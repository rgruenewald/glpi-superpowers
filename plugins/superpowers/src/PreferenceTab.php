<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CommonGLPI;
use Preference;
use Session;

final class PreferenceTab extends CommonGLPI
{
    public static function getTypeName($nb = 0): string
    {
        return __('Ticket notifications', 'superpowers');
    }

    public function getTabNameForItem(CommonGLPI $item, $withtemplate = 0)
    {
        return $item instanceof Preference && NotificationSettings::enabled('notifications')
            && Preferences::entities((int) Session::getLoginUserID())
            ? self::createTabEntry(self::getTypeName(), 0, null, 'ti ti-bell') : '';
    }

    public static function displayTabContentForItem(CommonGLPI $item, $tabnum = 1, $withtemplate = 0)
    {
        global $CFG_GLPI;
        if (!$item instanceof Preference || !NotificationSettings::enabled('notifications')) {
            return false;
        }
        $user = (int) Session::getLoginUserID();
        $parents = [];
        $entities = Preferences::entities($user, $parents);
        if (!$entities) {
            return false;
        }
        $saved = Preferences::all($user);
        // One field per form, not one extra POST variable per entity.
        $baseline = [];
        foreach ($entities as $id => $_) {
            $effective = Preferences::effective($saved, $id, $parents);
            $baseline[] = $id . ':' . Preferences::baseline($effective, isset($saved[$id]));
        }
        $original = '<input type="hidden" name="original" value="' . implode(',', $baseline) . '">';
        $labels = [
            'notify_new' => __('New tickets', 'superpowers'),
            'notify_unassigned' => __('Replies to unassigned tickets', 'superpowers'),
            'notify_assigned' => __('Replies to my tickets', 'superpowers'),
            'notify_assignment' => __('Assignments to me', 'superpowers'),
        ];
        $url = $CFG_GLPI['root_doc'] . '/plugins/superpowers/front/preferences.php';
        echo '<details class="card sp-glass-tile p-3 mb-2"><summary>'
            . htmlescape(__('Change notifications for several entities', 'superpowers')) . '</summary>'
            . '<form data-sp-presets method="post" action="' . htmlescape($url) . '"><p class="mt-2">'
            . htmlescape(__('A preset replaces all four switches. Child entities inherit changes unless they have their own settings.', 'superpowers'))
            . '</p><fieldset><legend class="fs-5">' . htmlescape(__('Select entities', 'superpowers')) . '</legend>';
        foreach ($entities as $id => $name) {
            echo '<label class="form-check text-break"><input type="checkbox" class="form-check-input" name="entities[]" value="'
                . $id . '">' . htmlescape($name) . '</label>';
        }
        echo '</fieldset><label class="form-label">' . htmlescape(__('Preset', 'superpowers'))
            . '<select class="form-select mt-1" required name="preset"><option value=""></option>';
        foreach ([
            'mine' => __('Only assignments to me and replies to my tickets', 'superpowers'),
            'inbox' => __('Only new tickets and replies to unassigned tickets', 'superpowers'),
            'inherit' => __('Use inherited settings (off if none)', 'superpowers'),
            'off' => __('Turn off for selected entities', 'superpowers'),
            'off_all' => __('Turn off for ALL listed entities, regardless of selection', 'superpowers'),
        ] as $value => $label) {
            echo '<option value="' . $value . '">' . htmlescape($label) . '</option>';
        }
        echo '</select></label>' . $original . '<input type="hidden" name="complete" value="1">'
            . '<input type="hidden" name="entity_scope" value="' . Preferences::entityScope($user, $entities) . '">'
            . '<button type="submit" class="btn btn-primary">' . htmlescape(__('Apply preset', 'superpowers'))
            . '</button></form></details>';
        echo '<form class="card sp-glass-tile" data-autosave data-sp-preferences method="post" action="' . htmlescape($url) . '">';
        echo '<div class="card-body"><table class="table align-middle mb-0"><thead><tr class="d-none d-lg-table-row">';
        foreach ([__('Entity', 'superpowers'), ...array_values($labels)] as $label) {
            echo '<th scope="col" class="text-wrap">' . htmlescape($label) . '</th>';
        }
        echo '</tr></thead><tbody>';
        foreach ($entities as $id => $name) {
            $effective = Preferences::effective($saved, $id, $parents);
            echo '<tr data-entity="' . $id . '" class="d-block d-lg-table-row border-bottom"><th scope="row" class="d-block d-lg-table-cell text-wrap text-break">'
                . htmlescape($name) . '<span class="d-block fw-normal">'
                . htmlescape(isset($saved[$id]) ? __('Custom settings', 'superpowers') : __('Inherited or default', 'superpowers'))
                . ' · ' . array_sum($effective) . '/4</span></th>';
            foreach ($labels as $key => $label) {
                echo '<td class="d-block d-lg-table-cell text-lg-center"><label class="form-check form-switch d-flex align-items-center gap-2 justify-content-lg-center p-1 m-0">'
                    . '<input class="form-check-input m-0 flex-shrink-0" type="checkbox" name="prefs[' . $id . '][' . $key . ']" value="1"'
                    . (!empty($effective[$key]) ? ' checked' : '') . ' aria-label="' . htmlescape($name . ': ' . $label) . '">'
                    . '<span class="d-lg-none">' . htmlescape($label) . '</span></label>';
                if ($key === array_key_last($labels)) {
                    echo '<input type="hidden" name="prefs[' . $id . '][complete]" value="1">';
                }
                echo '</td>';
            }
            echo '</tr>';
        }
        echo '</tbody></table></div>' . $original . '<input type="hidden" name="complete" value="1">'
            . '<div data-fallback class="card-footer sticky-bottom bg-body d-flex align-items-center gap-3 flex-wrap">'
            . '<button type="submit" class="btn btn-primary ms-auto order-last"><i class="ti ti-device-floppy me-1" aria-hidden="true"></i>'
            . htmlescape(__('Save', 'superpowers')) . '</button>'
            . '<span role="status" data-unsaved hidden>' . htmlescape(__('Unsaved changes', 'superpowers')) . '</span></div></form>';
        return true;
    }
}

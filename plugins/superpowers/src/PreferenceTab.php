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
        $entities = Preferences::entities($user);
        if (!$entities) {
            return false;
        }
        $saved = Preferences::all($user);
        $labels = [
            'notify_new' => __('New tickets', 'superpowers'),
            'notify_unassigned' => __('Replies to unassigned tickets', 'superpowers'),
            'notify_assigned' => __('Replies to my tickets', 'superpowers'),
            'notify_assignment' => __('Assignments to me', 'superpowers'),
        ];
        $url = $CFG_GLPI['root_doc'] . '/plugins/superpowers/front/preferences.php';
        echo '<form class="card" data-autosave data-sp-preferences method="post" action="' . htmlescape($url) . '">';
        echo '<div class="card-body"><table class="table align-middle mb-0"><thead><tr class="d-none d-lg-table-row">';
        foreach ([__('Entity', 'superpowers'), ...array_values($labels)] as $label) {
            echo '<th scope="col" class="text-wrap">' . htmlescape($label) . '</th>';
        }
        echo '</tr></thead><tbody>';
        foreach ($entities as $id => $name) {
            $effective = Preferences::effective($saved, $id);
            echo '<tr class="d-block d-lg-table-row border-bottom"><th scope="row" class="d-block d-lg-table-cell text-wrap text-break">'
                . htmlescape($name) . '</th>';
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
        echo '</tbody></table></div><div data-fallback class="card-footer sticky-bottom bg-body d-flex align-items-center gap-3 flex-wrap">'
            . '<button type="submit" class="btn btn-primary ms-auto order-last"><i class="ti ti-device-floppy me-1" aria-hidden="true"></i>'
            . htmlescape(__('Save', 'superpowers')) . '</button>'
            . '<span role="status" data-unsaved hidden>' . htmlescape(__('Unsaved changes', 'superpowers')) . '</span></div></form>';
        return true;
    }
}

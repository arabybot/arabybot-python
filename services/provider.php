<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

\defined('_JEXEC') or die;

use ArabyBot\Plugin\System\ArabybotChat\Extension\ArabybotChat;
use Joomla\CMS\Extension\PluginInterface;
use Joomla\CMS\Factory;
use Joomla\CMS\Plugin\PluginHelper;
use Joomla\DI\Container;
use Joomla\DI\ServiceProviderInterface;

return new class () implements ServiceProviderInterface {
    public function register(Container $container): void
    {
        $container->set(PluginInterface::class, function () {
            $plugin = new ArabybotChat((array) PluginHelper::getPlugin('system', 'arabybotchat'));
            $plugin->setApplication(Factory::getApplication());

            return $plugin;
        });
    }
};

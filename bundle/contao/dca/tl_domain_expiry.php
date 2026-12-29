<?php

declare(strict_types=1);

use Contao\DataContainer;
use Contao\DC_Table;

$GLOBALS['TL_DCA']['tl_domain_expiry'] = [
    'config' => [
        'dataContainer' => DC_Table::class,
        'sql' => [
            'keys' => [
                'id' => 'primary',
                'address' => 'index',
            ],
        ],
    ],
    'list' => [
        'sorting' => [
            'mode' => DataContainer::MODE_SORTABLE,
            'fields' => ['address'],
            'panelLayout' => 'filter;sort,search,limit',
            'defaultSearchField' => 'address',
        ],
        'label' => [
            'fields' => ['address', 'domain_expires', 'certificate_expires'],
            'showColumns' => true,
        ],
        'operations' => ['edit', 'delete', 'toggle', 'show'],
    ],
    'palettes' => [
        'default' => '{address_legend},address,watched',
    ],
    'fields' => [
        'id' => [
            'sql' => ['type' => 'integer', 'unsigned' => true, 'autoincrement' => true],
        ],
        'tstamp' => [
            'sql' => ['type' => 'integer', 'default' => 0, 'unsigned' => true],
        ],
        'address' => [
            'search' => true,
            'sorting' => true,
            'flag' => DataContainer::SORT_ASC,
            'inputType' => 'text',
            'eval' => ['mandatory' => true, 'unique' => true, 'maxlength' => 255, 'decodeEntities' => true, 'tl_class' => 'w50'],
            'sql' => ['type' => 'string', 'length' => 255, 'default' => ''],
        ],
        'watched' => [
            'filter' => true,
            'toggle' => true,
            'inputType' => 'checkbox',
            'eval' => ['tl_class' => 'w50 m12'],
            'sql' => ['type' => 'boolean', 'default' => true],
        ],
        'domain' => [
            'eval' => ['doNotCopy' => true],
            'sql' => ['type' => 'string', 'length' => 255, 'default' => ''],
        ],
        'domain_expires' => [
            'sorting' => true,
            'flag' => DataContainer::SORT_ASC,
            'eval' => ['rgxp' => 'date', 'doNotCopy' => true],
            'sql' => ['type' => 'bigint', 'default' => 0],
        ],
        'domain_note' => [
            'eval' => ['doNotShow' => true, 'doNotCopy' => true],
            'sql' => ['type' => 'string', 'length' => 16, 'default' => ''],
        ],
        'domain_warned' => [
            'eval' => ['doNotShow' => true, 'doNotCopy' => true],
            'sql' => ['type' => 'string', 'length' => 32, 'default' => ''],
        ],
        'certificate_expires' => [
            'sorting' => true,
            'flag' => DataContainer::SORT_ASC,
            'eval' => ['rgxp' => 'date', 'doNotCopy' => true],
            'sql' => ['type' => 'bigint', 'default' => 0],
        ],
        'certificate_note' => [
            'eval' => ['doNotShow' => true, 'doNotCopy' => true],
            'sql' => ['type' => 'string', 'length' => 16, 'default' => ''],
        ],
        'certificate_warned' => [
            'eval' => ['doNotShow' => true, 'doNotCopy' => true],
            'sql' => ['type' => 'string', 'length' => 32, 'default' => ''],
        ],
        'checked' => [
            'eval' => ['rgxp' => 'datim', 'doNotCopy' => true],
            'sql' => ['type' => 'bigint', 'default' => 0],
        ],
    ],
];

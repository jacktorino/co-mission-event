<?php

return [

    'conference' => [
        'label' => 'Conference',
        'icon' => 'Presentation',
        'sections' => [
            'basic' => [
                'label' => 'Conference Information',
                'fields' => [
                    'theme' => [
                        'label' => 'Conference Theme',
                        'type' => 'text',
                        'required' => true,
                    ],
                    'edition' => [
                        'label' => 'Edition',
                        'type' => 'text',
                    ],
                    'website' => [
                        'label' => 'Conference Website',
                        'type' => 'url',
                    ],
                ],
            ],
            'speakers' => [
                'label' => 'Speakers',
                'type' => 'repeater',
                'fields' => [
                    'name' => ['label' => 'Speaker Name', 'type' => 'text'],
                    'title' => ['label' => 'Position', 'type' => 'text'],
                    'bio' => ['label' => 'Biography', 'type' => 'textarea'],
                ],
            ],
            'sponsors' => [
                'label' => 'Sponsors',
                'type' => 'repeater',
                'fields' => [
                    'name' => ['label' => 'Sponsor Name', 'type' => 'text'],
                    'website' => ['label' => 'Website', 'type' => 'url'],
                ],
            ],
        ],
    ],

    'wedding' => [
        'label' => 'Wedding',
        'icon' => 'Heart',
        'sections' => [
            'couple' => [
                'label' => 'Couple Information',
                'fields' => [
                    'partner_one' => ['label' => 'First Partner', 'type' => 'text', 'required' => true],
                    'partner_two' => ['label' => 'Second Partner', 'type' => 'text', 'required' => true],
                ],
            ],
            'ceremony' => [
                'label' => 'Ceremony Details',
                'fields' => [
                    'ceremony_venue' => ['label' => 'Ceremony Venue', 'type' => 'text'],
                    'ceremony_time' => ['label' => 'Ceremony Time', 'type' => 'datetime-local'],
                ],
            ],
            'reception' => [
                'label' => 'Reception Details',
                'fields' => [
                    'reception_venue' => ['label' => 'Reception Venue', 'type' => 'text'],
                    'dress_code' => ['label' => 'Dress Code', 'type' => 'text'],
                ],
            ],
        ],
    ],

    'tournament' => [
        'label' => 'Sports Tournament',
        'icon' => 'Trophy',
        'sections' => [
            'competition' => [
                'label' => 'Competition Details',
                'fields' => [
                    'format' => [
                        'label' => 'Tournament Format',
                        'type' => 'select',
                        'options' => [
                            'single_elimination' => 'Single Elimination',
                            'double_elimination' => 'Double Elimination',
                            'round_robin' => 'Round Robin',
                        ],
                        'required' => true,
                    ],
                    'sport' => ['label' => 'Sport', 'type' => 'text'],
                    'number_of_teams' => ['label' => 'Number of Teams', 'type' => 'number'],
                ],
            ],
            'rules' => [
                'label' => 'Rules and Regulations',
                'fields' => [
                    'rules' => ['label' => 'Tournament Rules', 'type' => 'textarea'],
                ],
            ],
        ],
    ],

    'concert' => [
        'label' => 'Concert',
        'icon' => 'Music',
        'sections' => [
            'performance' => [
                'label' => 'Performance Details',
                'fields' => [
                    'headline_artist' => ['label' => 'Headline Artist', 'type' => 'text'],
                    'genre' => ['label' => 'Music Genre', 'type' => 'text'],
                    'stage_name' => ['label' => 'Stage Name', 'type' => 'text'],
                ],
            ],
            'performers' => [
                'label' => 'Performers',
                'type' => 'repeater',
                'fields' => [
                    'name' => ['label' => 'Performer', 'type' => 'text'],
                    'performance_time' => ['label' => 'Performance Time', 'type' => 'text'],
                ],
            ],
        ],
    ],

    'general' => [
        'label' => 'General Event',
        'icon' => 'Calendar',
        'sections' => [],
    ],

];

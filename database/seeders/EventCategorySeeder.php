<?php

namespace Database\Seeders;

use App\Models\EventCategory;
use App\Models\EventType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class EventCategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
public function run(): void
{
    $data = [
        ['Business and Corporate', 'Briefcase', '#2563eb', [
            'Business Conferences' => 'conference', 'Corporate Meetings' => 'forum', 'Seminars' => 'workshop',
            'Workshops' => 'workshop', 'Networking Events' => 'forum', 'Trade Shows' => 'expo',
            'Expos and Exhibitions' => 'expo', 'Product Launches' => 'ceremony', 'Company Anniversaries' => 'party',
            'Corporate Award Ceremonies' => 'ceremony', 'Shareholder Meetings' => 'forum', 'Business Summits' => 'conference',
        ]],
        ['Educational and Academic', 'GraduationCap', '#7c3aed', [
            'Graduation Ceremonies' => 'ceremony', 'Academic Conferences' => 'academic', 'Research Symposiums' => 'academic',
            'Student Orientation' => 'workshop', 'Science Fairs' => 'expo', 'Academic Competitions' => 'competition',
            'Educational Workshops' => 'workshop', 'Hackathons' => 'competition', 'Career Fairs' => 'expo',
            'University Open Days' => 'festival', 'Debate Competitions' => 'competition', 'Training Programs' => 'workshop',
        ]],
        ['Entertainment and Cultural', 'Music', '#db2777', [
            'Music Concerts' => 'concert', 'Music Festivals' => 'festival', 'Film Festivals' => 'festival',
            'Theatre Performances' => 'show', 'Comedy Shows' => 'show', 'Art Exhibitions' => 'expo',
            'Cultural Festivals' => 'festival', 'Fashion Shows' => 'show', 'Talent Shows' => 'competition',
            'Dance Performances' => 'show', 'Food Festivals' => 'festival', 'Street Festivals' => 'festival',
        ]],
        ['Sports and Fitness', 'Trophy', '#ea580c', [
            'Football Tournaments' => 'tournament', 'Basketball Tournaments' => 'tournament', 'Volleyball Tournaments' => 'tournament',
            'Marathon Events' => 'race', 'Running Competitions' => 'race', 'Swimming Competitions' => 'race',
            'Cycling Events' => 'race', 'Boxing Matches' => 'tournament', 'Martial Arts Competitions' => 'tournament',
            'Esports Tournaments' => 'tournament', 'Fitness Competitions' => 'competition', "Rubik's Cube Competitions" => 'competition',
        ]],
        ['Social and Private', 'PartyPopper', '#e11d48', [
            'Weddings' => 'wedding', 'Birthday Parties' => 'party', 'Anniversary Celebrations' => 'party',
            'Family Reunions' => 'party', 'Engagement Parties' => 'party', 'Baby Showers' => 'party',
            'Bridal Showers' => 'party', 'Graduation Parties' => 'party', 'Private Dinners' => 'party',
            'Reunion Gatherings' => 'party',
        ]],
        ['Government and Political', 'Landmark', '#475569', [
            'Government Conferences' => 'conference', 'International Summits' => 'forum', 'Diplomatic Meetings' => 'forum',
            'Political Rallies' => 'rally', 'Public Consultations' => 'forum', 'Town Hall Meetings' => 'forum',
            'National Celebrations' => 'festival', 'Official Ceremonies' => 'ceremony', 'Public Forums' => 'forum',
        ]],
        ['Religious and Spiritual', 'Church', '#ca8a04', [
            'Religious Festivals' => 'festival', 'Worship Gatherings' => 'rally', 'Prayer Meetings' => 'rally',
            'Religious Conferences' => 'conference', 'Pilgrimages' => 'retreat', 'Spiritual Retreats' => 'retreat',
            'Christmas Celebrations' => 'festival', 'Easter Celebrations' => 'festival', 'Diwali Celebrations' => 'festival',
            'Ramadan and Eid Events' => 'festival', 'Buddhist Festivals' => 'festival',
        ]],
        ['Technology and Innovation', 'Cpu', '#0891b2', [
            'Technology Conferences' => 'conference', 'Developer Conferences' => 'conference', 'AI Summits' => 'conference',
            'Startup Events' => 'forum', 'Pitch Competitions' => 'competition', 'Hackathons' => 'competition',
            'Innovation Expos' => 'expo', 'Cybersecurity Conferences' => 'conference', 'Webinars' => 'webinar',
            'Product Demonstrations' => 'webinar', 'Tech Meetups' => 'forum',
        ]],
        ['Community and Charity', 'HeartHandshake', '#16a34a', [
            'Charity Fundraisers' => 'fundraiser', 'Volunteer Programs' => 'drive', 'Blood Donation Drives' => 'drive',
            'Community Outreach' => 'drive', 'Environmental Campaigns' => 'drive', 'Tree Planting Activities' => 'drive',
            'Awareness Campaigns' => 'drive', 'Disaster Relief Events' => 'drive', 'Community Gatherings' => 'rally',
        ]],
        ['Food, Hospitality and Tourism', 'Utensils', '#d97706', [
            'Food and Beverage Festivals' => 'festival', 'Culinary Competitions' => 'competition', 'Food Tasting Events' => 'festival',
            'Tourism Expos' => 'expo', 'Travel Fairs' => 'expo', 'Hotel Conferences' => 'conference',
            'Hospitality Summits' => 'conference', 'Restaurant Openings' => 'ceremony',
        ]],
        ['Health and Wellness', 'HeartPulse', '#dc2626', [
            'Medical Conferences' => 'conference', 'Health Awareness Campaigns' => 'drive', 'Medical Missions' => 'drive',
            'Health Fairs' => 'expo', 'Wellness Retreats' => 'retreat', 'Fitness Workshops' => 'workshop',
            'Mental Wellness Seminars' => 'workshop', 'Medical Training Programs' => 'workshop',
        ]],
        ['Fashion, Beauty and Lifestyle', 'Shirt', '#c026d3', [
            'Fashion Weeks' => 'festival', 'Beauty Expos' => 'expo', 'Makeup Workshops' => 'workshop',
            'Fashion Shows' => 'show', 'Lifestyle Exhibitions' => 'expo', 'Beauty Product Launches' => 'ceremony',
            'Design Conferences' => 'conference',
        ]],
    ];

    foreach ($data as $i => [$name, $icon, $color, $types]) {
        $cat = EventCategory::updateOrCreate(
            ['slug' => Str::slug($name)],
            [
                'name' => $name, 'icon' => $icon, 'color' => $color, 'sort_order' => $i,
                'image' => '/images/categories/' . Str::slug($name) . '.jpg',
            ]
        );

        foreach ($types as $typeName => $template) {
            // Category is in the slug because a few names (Hackathons, Fashion Shows) appear in two categories.
            EventType::updateOrCreate(
                ['slug' => Str::slug($name . ' ' . $typeName)],
                [
                    'category_id' => $cat->id,
                    'name' => $typeName,
                    'template' => $template,
                ]
            );
        }

        EventType::updateOrCreate(
            ['slug' => Str::slug($name . ' other')],
            ['category_id' => $cat->id, 'name' => 'Other', 'template' => 'general']
        );
    }
}

}

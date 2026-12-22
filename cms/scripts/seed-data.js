'use strict';
// Locations and blog categories. Service areas, solutions, sectors and projects
// are entered in the dashboard; nothing here targets the main website.

const locations = [
  ['africa', 'Africa', 'region'],
  ['kenya', 'Kenya', 'country', 'KE', 'africa'],
  ['uganda', 'Uganda', 'country', 'UG', 'africa'],
  ['nigeria', 'Nigeria', 'country', 'NG', 'africa'],
  ['somalia', 'Somalia', 'country', 'SO', 'africa'],
  ['northern-kenya', 'Northern Kenya', 'region', null, 'kenya'],
  ['laikipia', 'Laikipia', 'county', null, 'kenya'],
  ['kirinyaga', 'Kirinyaga', 'county', null, 'kenya'],
  ['migori', 'Migori', 'county', null, 'kenya'],
  ['taita-taveta', 'Taita Taveta', 'county', null, 'kenya'],
  ['kitui', 'Kitui', 'county', null, 'kenya'],
  ['butula', 'Butula', 'place', null, 'kenya'],
];

const categories = [
  ['project-stories', 'Project stories', 'What we built, for whom, and what changed.', '#002B47'],
  ['guides', 'Guides', 'Practical how-to articles.', '#1F7A5C'],
  ['insights', 'Insights', 'Analysis and opinion on maps, data and decisions.', '#B4541A'],
  ['company-news', 'Company news', 'Announcements, events and hiring.', '#5B4B8A'],
];

module.exports = { locations, categories };

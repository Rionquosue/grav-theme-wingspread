app.FilterView = Backbone.View.extend({
  el: '.navbar-controls',
  controlsTemplate: _.template($('#controls-template').html()),
  filterTemplate: _.template($('#filter-navbar-template').html()),

  render() {
    this.$el.append(this.controlsTemplate());
    return this;
  },
  events: {
    'click .sort-button': 'sortControls',
    'click .search-button': 'search',
    'click .dash-button': 'dashboard',
    'click #published-desc': 'publishedDesc',
    'click #modified-desc': 'modifiedDesc'
  },
  destroy() {
    this.model.destroy();
  },
  sortControls() {
    if ($('.filter-navbar').html().length === 0) {
      $('.filter-navbar').html(this.filterTemplate());
      $('#items').fadeIn();
    } else {
      $('#items').fadeOut('normal', () => $('.filter-navbar').html(''));
    }
    app.refreshGrid();
  },
  search() {
    app.toggleSearch();
  },
  dashboard() {
    window.open(app.admin_dash_url, '_blank')?.focus();
  },
  publishedDesc(ev) {
    $(ev.currentTarget).parents('li').addClass('uk-active');
  },
  modifiedDesc(ev) {
    $(ev.currentTarget).parents('li').addClass('uk-active');
  }
});

app.Card = Backbone.Model.extend({
  defaults: {
    dataCaptured: false,
    dataToBeRendered: true
  },
  initialize(attributes) {
    this.jurl = attributes.jurl;
    this.loaded = this.fetch().done(() => {
      app.cardList.sortByField('lastmodified_ticks', 'descending');
      this.set('dataCaptured', true);
    });
  },
  url() {
    return this.jurl + '.json';
  }
});

class ConstraintsController {
  get(req, res) {
    res.success({
      generalFileds: {
        length10: 10,
        length25: 25,
        length50: 50,
        length100: 100,
        length250: 250,
        length500: 500,
        length1000: 1000,
        length2000: 2000,
        length5000: 5000,
        length10000: 10000,
        length20000: 20000
      }
    });
  }
}

module.exports = new ConstraintsController();

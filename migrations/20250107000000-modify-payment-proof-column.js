'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Modify payment_proof column from TEXT to VARCHAR
    await queryInterface.changeColumn('tickets', 'payment_proof', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Path file gambar bukti pembayaran'
    });
  },

  down: async (queryInterface, Sequelize) => {
    // Revert payment_proof column back to TEXT
    await queryInterface.changeColumn('tickets', 'payment_proof', {
      type: Sequelize.TEXT,
      allowNull: true,
      comment: 'Base64 gambar bukti pembayaran'
    });
  }
};
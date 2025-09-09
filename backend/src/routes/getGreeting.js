const GREETING = 'AI ToDo List!';

module.exports = async (req, res) => {
    res.send({
        greeting: GREETING,
    });
};

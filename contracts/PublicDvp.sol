// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// The public baseline: a plain atomic delivery versus payment for two ERC-20 tokens.
/// Both legs move in one transaction or neither does. Everything else stays as public as any ERC-20.
contract PublicDvp {
    struct Offer {
        address maker;
        address taker;
        address give;
        uint256 giveAmount;
        address get;
        uint256 getAmount;
        uint256 deadline;
        bool open;
    }

    Offer[] public offers;

    event Offered(uint256 indexed id, address indexed maker, address indexed taker);
    event Settled(uint256 indexed id);

    function offer(address taker, address give, uint256 giveAmount, address get, uint256 getAmount, uint256 deadline)
        external
        returns (uint256 id)
    {
        id = offers.length;
        offers.push(Offer(msg.sender, taker, give, giveAmount, get, getAmount, deadline, true));
        emit Offered(id, msg.sender, taker);
    }

    function accept(uint256 id) external {
        Offer storage o = offers[id];
        require(o.open && msg.sender == o.taker && block.timestamp <= o.deadline, "closed");
        o.open = false;
        require(IERC20(o.give).transferFrom(o.maker, o.taker, o.giveAmount), "asset leg");
        require(IERC20(o.get).transferFrom(o.taker, o.maker, o.getAmount), "cash leg");
        emit Settled(id);
    }
}

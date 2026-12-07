// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Tests only: 6-decimal stable coin.
contract MockUSDC is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

/// @dev Tests only: a coin that returns false instead of reverting, to prove failures are caught.
contract MockUSDCMacet is ERC20 {
    bool public macet;

    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }

    function setMacet(bool m) external {
        macet = m;
    }

    function transferFrom(address from, address to, uint256 value) public override returns (bool) {
        if (macet) revert("macet");
        return super.transferFrom(from, to, value);
    }
}

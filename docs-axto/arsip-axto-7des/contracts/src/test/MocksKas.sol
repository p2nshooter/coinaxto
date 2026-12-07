// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {
    ItemType, SpentItem, ReceivedItem, ZoneParameters, OrderComponents, IZoneSeaport
} from "../AxtoKasNFT.sol";

/// @dev Hanya untuk tes: WETH9 persis (withdraw memakai `transfer` = 2.300 gas, transferFrom tanpa izin bila dari diri sendiri).
contract MockWETH9 {
    string public name = "Wrapped Ether";
    string public symbol = "WETH";
    uint8 public decimals = 18;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed src, address indexed dst, uint256 wad);
    event Approval(address indexed src, address indexed guy, uint256 wad);

    receive() external payable {
        deposit();
    }

    function deposit() public payable {
        balanceOf[msg.sender] += msg.value;
    }

    function withdraw(uint256 wad) public {
        require(balanceOf[msg.sender] >= wad);
        balanceOf[msg.sender] -= wad;
        payable(msg.sender).transfer(wad);
    }

    function totalSupply() public view returns (uint256) {
        return address(this).balance;
    }

    function approve(address guy, uint256 wad) public returns (bool) {
        allowance[msg.sender][guy] = wad;
        emit Approval(msg.sender, guy, wad);
        return true;
    }

    function transfer(address dst, uint256 wad) public returns (bool) {
        return transferFrom(msg.sender, dst, wad);
    }

    function transferFrom(address src, address dst, uint256 wad) public returns (bool) {
        require(balanceOf[src] >= wad);
        if (src != msg.sender && allowance[src][msg.sender] != type(uint256).max) {
            require(allowance[src][msg.sender] >= wad);
            allowance[src][msg.sender] -= wad;
        }
        balanceOf[src] -= wad;
        balanceOf[dst] += wad;
        emit Transfer(src, dst, wad);
        return true;
    }
}

/// @dev Hanya untuk tes: tiruan Seaport — memindah NFT & uang lalu memanggil zone seperti Seaport 1.6 (authorizeOrder
///      sebelum, validateOrder sesudah perpindahan). Perilaku Seaport ASLI diuji terpisah di rantai Base nyata.
contract MockSeaportKas {
    mapping(bytes32 => uint256[2]) private _status;

    function getOrderHash(OrderComponents calldata o) external pure returns (bytes32) {
        return keccak256(abi.encode(o));
    }

    function setStatus(bytes32 h, uint256 filled, uint256 size) external {
        _status[h] = [filled, size];
    }

    function getOrderStatus(bytes32 h) external view returns (bool, bool, uint256, uint256) {
        return (_status[h][1] != 0, false, _status[h][0], _status[h][1]);
    }

    /// @param penerimaNft biasanya = pemanggil (fulfiller); boleh lain untuk menguji penolakan
    function isi(
        address zone,
        address offerer,
        SpentItem[] calldata offer,
        ReceivedItem[] calldata bayar,
        address penerimaNft,
        bytes32 orderHash
    ) external payable {
        ZoneParameters memory z = _z(orderHash, offerer, offer, bayar);
        require(IZoneSeaport(zone).authorizeOrder(z) == IZoneSeaport.authorizeOrder.selector, "authorize");
        _pindah(offerer, offer, bayar, penerimaNft);
        require(IZoneSeaport(zone).validateOrder(z) == IZoneSeaport.validateOrder.selector, "validate");
    }

    /// @notice Dua pesanan (masing-masing 1 NFT + 1 pembayaran) dalam satu transaksi seperti
    ///         `fulfillAvailableAdvancedOrders`: SEMUA perpindahan dulu, baru `validateOrder` per pesanan.
    function isiDua(address zone, address offerer, SpentItem[] calldata offer, ReceivedItem[] calldata bayar, bytes32 h)
        external
        payable
    {
        require(offer.length == 2 && bayar.length == 2, "dua");
        ZoneParameters memory za = _z(h, offerer, offer[0:1], bayar[0:1]);
        ZoneParameters memory zb = _z(bytes32(uint256(h) + 1), offerer, offer[1:2], bayar[1:2]);
        require(IZoneSeaport(zone).authorizeOrder(za) == IZoneSeaport.authorizeOrder.selector, "authorize");
        require(IZoneSeaport(zone).authorizeOrder(zb) == IZoneSeaport.authorizeOrder.selector, "authorize");
        _pindah(offerer, offer, bayar, msg.sender);
        require(IZoneSeaport(zone).validateOrder(za) == IZoneSeaport.validateOrder.selector, "validate");
        require(IZoneSeaport(zone).validateOrder(zb) == IZoneSeaport.validateOrder.selector, "validate");
    }

    function _z(bytes32 h, address offerer, SpentItem[] calldata offer, ReceivedItem[] calldata bayar)
        private
        view
        returns (ZoneParameters memory)
    {
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = h;
        return ZoneParameters(h, msg.sender, offerer, offer, bayar, "", hs, block.timestamp, block.timestamp + 1, 0);
    }

    function _pindah(address offerer, SpentItem[] calldata offer, ReceivedItem[] calldata bayar, address penerimaNft)
        private
    {
        for (uint256 i; i < offer.length; ++i) {
            SpentItem calldata s = offer[i];
            if (s.itemType == ItemType.ERC721) IERC721(s.token).transferFrom(offerer, penerimaNft, s.identifier);
            else if (s.itemType == ItemType.ERC1155) {
                IERC1155(s.token).safeTransferFrom(offerer, penerimaNft, s.identifier, s.amount, "");
            } else {
                IERC20(s.token).transferFrom(offerer, penerimaNft, s.amount);
            }
        }
        for (uint256 i; i < bayar.length; ++i) {
            ReceivedItem calldata r = bayar[i];
            if (r.itemType == ItemType.NATIVE) {
                (bool ok,) = r.recipient.call{value: r.amount}("");
                require(ok, "eth");
            } else {
                require(IERC20(r.token).transferFrom(msg.sender, r.recipient, r.amount), "erc20");
            }
        }
    }
}

/// @dev Hanya untuk tes: wallet kontrak (pembeli/pemilik) yang bisa menerima, menolak, atau mencoba masuk lagi saat
///      menerima ETH.
contract MockAktor is IERC721Receiver, IERC1155Receiver {
    uint8 public mode; // 0 terima ETH · 1 tolak ETH · 2 saat menerima ETH panggil `target` dengan `dataLagi`
    address public target;
    bytes public dataLagi;
    bool public sudahMasukLagi;
    bool public masukLagiBerhasil;

    function atur(uint8 m, address t, bytes calldata d) external {
        mode = m;
        target = t;
        dataLagi = d;
        sudahMasukLagi = false;
        masukLagiBerhasil = false;
    }

    function panggil(address t, uint256 nilai, bytes calldata data) external payable returns (bytes memory r) {
        bool ok;
        (ok, r) = t.call{value: nilai}(data);
        if (!ok) {
            assembly {
                revert(add(r, 32), mload(r))
            }
        }
    }

    receive() external payable {
        if (mode == 1) revert("tolak ETH");
        if (mode == 2 && !sudahMasukLagi) {
            sudahMasukLagi = true;
            (masukLagiBerhasil,) = target.call(dataLagi);
        }
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        return this.onERC1155BatchReceived.selector;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == type(IERC721Receiver).interfaceId || id == type(IERC1155Receiver).interfaceId
            || id == type(IERC165).interfaceId;
    }
}

/// @dev Hanya untuk tes: mengirim ETH dengan 2.300 gas (`transfer`), seperti sebagian marketplace mengirim royalti.
contract MockPengirimHemat {
    function kirim(address payable ke) external payable {
        ke.transfer(msg.value);
    }
}

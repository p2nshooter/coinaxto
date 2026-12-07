// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface IKasPindah {
    function pindah(address dari, address ke, uint256 nomor) external;
}

/**
 * @title AxtoMuseum721 — one museum gallery, minted when a work is bought and sent straight to the buyer.
 * @notice Every transfer — through a marketplace or wallet to wallet — is reported to the Kas, which keeps each work's
 *  holder number and its buyback right. The report cannot be skipped (no try/catch here) and the Kas never refuses a
 *  transfer. Nothing in this contract can be changed after deployment: no owner, no admin, no upgrade.
 */
contract AxtoMuseum721 is ERC721, ERC2981 {
    using Strings for uint256;

    address public immutable KAS;
    uint256 public immutable MAKS;
    string private _dasar;
    string private _kontrak;

    error BukanKas();
    error NomorTidakSah();

    constructor(
        string memory nama,
        string memory simbol,
        string memory dasarURI,
        string memory kontrakURI_,
        uint256 maks,
        address kas,
        address penerimaRoyalti,
        uint96 royaltiBps
    ) ERC721(nama, simbol) {
        require(kas != address(0) && penerimaRoyalti != address(0) && maks > 0 && royaltiBps <= 1000, "config");
        KAS = kas;
        MAKS = maks;
        _dasar = dasarURI;
        _kontrak = kontrakURI_;
        _setDefaultRoyalty(penerimaRoyalti, royaltiBps);
    }

    /// @notice Mints work `nomor` to `ke`; only the Kas, after the buyer has paid in the same transaction.
    function cetak(address ke, uint256 nomor) external {
        if (msg.sender != KAS) revert BukanKas();
        if (nomor == 0 || nomor > MAKS) revert NomorTidakSah();
        _mint(ke, nomor);
    }

    function ada(uint256 nomor) external view returns (bool) {
        return _ownerOf(nomor) != address(0);
    }

    function tokenURI(uint256 nomor) public view override returns (string memory) {
        _requireOwned(nomor);
        return string.concat(_dasar, nomor.toString());
    }

    function contractURI() external view returns (string memory) {
        return _kontrak;
    }

    function _update(address to, uint256 nomor, address auth) internal override returns (address from) {
        from = super._update(to, nomor, auth);
        IKasPindah(KAS).pindah(from, to, nomor);
    }

    function supportsInterface(bytes4 id) public view override(ERC721, ERC2981) returns (bool) {
        return ERC721.supportsInterface(id) || ERC2981.supportsInterface(id);
    }
}

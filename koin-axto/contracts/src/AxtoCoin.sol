// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/**
 * @title AXTO — Digital Utility Token (Base)
 * @notice Suplai awal 100.000.000 AXTO: 50.000.000 (50 %) ke Treasury pemilik (juga owner kontrak), 50.000.000 ke wallet
 *         likuiditas (sebagian langsung masuk kolam DEX, sisanya cadangan untuk menambah kedalaman kolam).
 *         Tanpa pajak transfer, tanpa blacklist, tanpa jeda, tanpa kunci perdagangan, tanpa cetak tersembunyi.
 *
 *         Tambah suplai hanya lewat pengumuman terbuka di rantai: owner mengumumkan penerima dan jumlah, koin baru baru bisa
 *         dicetak 7 hari kemudian (siapa pun boleh menjalankannya setelah itu), separuhnya (dibulatkan ke atas) otomatis ke
 *         Treasury pemilik — bagian pemilik atas semua koin yang pernah dicetak tetap 50 % — dan seluruh koin yang PERNAH
 *         dicetak tidak pernah melebihi 200.000.000 AXTO; koin yang dibakar tidak bisa dicetak ulang. Owner bisa membatalkan
 *         pengumuman sebelum dijalankan. Siapa pun bisa membakar koinnya sendiri.
 */
contract AxtoCoin is ERC20, ERC20Burnable, ERC20Permit, Ownable2Step {
    uint256 public constant SUPLAI_AWAL = 100_000_000 ether;
    uint256 public constant BAGIAN_TREASURY = 50_000_000 ether;
    uint256 public constant BATAS_CETAK = 200_000_000 ether;
    uint256 public constant JEDA_TAMBAH = 7 days;

    /// @notice Jumlah seluruh koin yang pernah dicetak, termasuk suplai awal. Tidak pernah turun, tidak pernah > BATAS_CETAK.
    uint256 public totalDicetak;

    struct Pengumuman {
        address penerima;
        address treasury;
        uint256 jumlah;
        uint256 berlakuMulai;
    }

    /// @notice Pengumuman tambah suplai yang sedang berjalan (jumlah 0 = tidak ada).
    Pengumuman public pengumuman;

    event TambahSuplaiDiumumkan(address indexed penerima, address indexed treasury, uint256 jumlah, uint256 berlakuMulai);
    event TambahSuplaiDibatalkan(address indexed penerima, uint256 jumlah);
    event SuplaiDitambah(address indexed penerima, address indexed treasury, uint256 jumlah, uint256 totalDicetak);

    error AlamatNol();
    error JumlahNol();
    error MelebihiBatas();
    error MasihAdaPengumuman();
    error TidakAdaPengumuman();
    error BelumWaktunya(uint256 berlakuMulai);

    constructor(address treasury_, address likuiditas_) ERC20("AXTO", "AXTO") ERC20Permit("AXTO") Ownable(treasury_) {
        if (likuiditas_ == address(0)) revert AlamatNol(); // treasury_ nol sudah ditolak Ownable
        _mint(treasury_, BAGIAN_TREASURY);
        _mint(likuiditas_, SUPLAI_AWAL - BAGIAN_TREASURY);
        totalDicetak = SUPLAI_AWAL;
    }

    /// @notice Umumkan tambah suplai sebanyak `jumlah` (total koin baru); bisa dicetak 7 hari lagi. Separuhnya (dibulatkan ke
    ///         atas) untuk Treasury = owner saat diumumkan, sisanya untuk `penerima`. Hanya satu pengumuman berjalan.
    function umumkanTambahSuplai(address penerima, uint256 jumlah) external onlyOwner {
        if (penerima == address(0)) revert AlamatNol();
        if (jumlah == 0) revert JumlahNol();
        if (pengumuman.jumlah != 0) revert MasihAdaPengumuman();
        if (totalDicetak + jumlah > BATAS_CETAK) revert MelebihiBatas();
        uint256 mulai = block.timestamp + JEDA_TAMBAH;
        pengumuman = Pengumuman(penerima, owner(), jumlah, mulai);
        emit TambahSuplaiDiumumkan(penerima, owner(), jumlah, mulai);
    }

    /// @notice Batalkan pengumuman yang belum dijalankan.
    function batalkanTambahSuplai() external onlyOwner {
        Pengumuman memory p = pengumuman;
        if (p.jumlah == 0) revert TidakAdaPengumuman();
        delete pengumuman;
        emit TambahSuplaiDibatalkan(p.penerima, p.jumlah);
    }

    /// @notice Cetak suplai yang sudah diumumkan, setelah jedanya lewat. Siapa pun boleh menjalankan; isinya sudah terkunci.
    function jalankanTambahSuplai() external {
        Pengumuman memory p = pengumuman;
        if (p.jumlah == 0) revert TidakAdaPengumuman();
        if (block.timestamp < p.berlakuMulai) revert BelumWaktunya(p.berlakuMulai);
        delete pengumuman;
        totalDicetak += p.jumlah; // <= BATAS_CETAK: diperiksa saat diumumkan, dan totalDicetak hanya naik di sini
        uint256 bagianPenerima = p.jumlah / 2;
        _mint(p.treasury, p.jumlah - bagianPenerima); // bagian Treasury tidak pernah kurang dari separuh
        _mint(p.penerima, bagianPenerima);
        emit SuplaiDitambah(p.penerima, p.treasury, p.jumlah, totalDicetak);
    }

    /// @dev Melepas kepemilikan hanya bila tidak ada pengumuman berjalan — agar tidak ada cetak tanpa owner yang bisa membatalkan.
    function renounceOwnership() public override onlyOwner {
        if (pengumuman.jumlah != 0) revert MasihAdaPengumuman();
        super.renounceOwnership();
    }
}

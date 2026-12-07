// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

interface IGaleriMuseum {
    function KAS() external view returns (address);
    function cetak(address ke, uint256 nomor) external;
    function ada(uint256 nomor) external view returns (bool);
    function ownerOf(uint256 nomor) external view returns (address);
    function transferFrom(address dari, address ke, uint256 nomor) external;
}

/**
 * @title AxtoKasV3 — „Kas NFT AXTO v3“ (aturan pemilik 7 Des 2026)
 * @notice Satu kas untuk galeri museum baru (AxtoMuseum721). Semua dalam USDC.
 *
 *  Beli (axto.io): pembeli membayar P × (1 − v) dengan kutipan bertanda tangan (EIP-712). Di transaksi yang sama:
 *   - R = P × (g − 3,5 %) langsung ke wallet BuyBack — cadangan buyback unit itu;
 *   - sisanya langsung ke wallet Owner;
 *   - NFT dicetak (atau dikirim dari wallet museum bila hasil buyback) langsung ke wallet pembeli.
 *   Kontrak tidak pernah menyimpan uang. g (persen buyback kotor, 50 % bawaan, promo boleh lebih) dan v (voucher) dikunci
 *   di catatan unit. Gift: tanpa cadangan, seluruhnya ke Owner, tanpa hak buyback.
 *
 *  Estafet: pembeli = Address 1. Setiap perpindahan ke alamat lain menaikkan urutan (Address 2, 3). Sampai di Address 4:
 *   hak buyback gugur permanen dan R dikirim dari wallet BuyBack ke wallet Owner di transaksi itu juga (bila izin wallet
 *   BuyBack kurang, dicatat sebagai utang yang bisa dilunasi siapa saja). Kas tidak pernah menolak perpindahan.
 *
 *  Buyback: pemegang Address 1–3 yang terdaftar mengirim NFT ke kontrak ini → dibayar R dari wallet BuyBack (izin
 *   `approve` USDC wallet BuyBack ke kontrak ini) → NFT diteruskan ke wallet museum untuk dijual lagi. Sekali per catatan.
 *
 *  Tidak bisa diubah: tanpa proxy, tanpa fungsi tarik, wallet akhir & rumus permanen. Owner hanya bisa: mendaftarkan
 *  galeri baru, mengganti kunci penanda tangan kutipan, dan menjeda pembelian/buyback (rem darurat).
 */
contract AxtoKasV3 is ReentrancyGuard, EIP712, IERC721Receiver {
    using SafeERC20 for IERC20;

    uint256 public constant BPS = 10_000;
    /// @notice Fee kreator 2,5 % + layanan platform 1 % — tidak ikut dibayarkan saat buyback.
    uint256 public constant FEE_BPS = 350;
    /// @notice Persen buyback kotor paling rendah (aturan dasar 50 %).
    uint256 public constant G_MIN = 5_000;

    bytes32 public constant KUTIPAN_TYPEHASH = keccak256(
        "Kutipan(address pembeli,address galeri,uint256 nomor,uint256 harga,uint16 g,uint16 v,bool gift,uint64 batas,uint256 nonce)"
    );

    IERC20 public immutable USDC;
    address public immutable BUYBACK;
    address public immutable OWNER;
    /// @notice Wallet museum: tujuan NFT hasil buyback, yang menjualnya lagi lewat kontrak ini.
    address public immutable MUSEUM;
    /// @notice Persen buyback kotor paling tinggi yang boleh dipakai promo (ditetapkan saat deploy).
    uint256 public immutable G_MAKS;

    address public penandaTangan;
    bool public jedaBeli;
    bool public jedaBuyback;
    mapping(address => bool) public galeri;
    mapping(address => bool) public terdaftar;
    mapping(uint256 => bool) public nonceTerpakai;

    enum Status { Kosong, Aktif, Gift, Ditebus, Gugur, GugurUtang }

    struct Unit {
        uint96 harga; // P, harga perdana sebelum voucher (USDC 6 desimal)
        uint96 cadangan; // R
        uint16 g; // persen buyback kotor (bps), terkunci
        uint16 v; // voucher (bps), terkunci
        uint8 ke; // pemegang ke-n (1–4)
        Status status;
        address pemegang;
    }

    mapping(address => mapping(uint256 => Unit)) private _unit;
    bool private _memindah; // perpindahan oleh kas sendiri saat menjual (bukan estafet)

    struct Kutipan {
        address pembeli;
        address galeri;
        uint256 nomor;
        uint256 harga;
        uint16 g;
        uint16 v;
        bool gift;
        uint64 batas;
        uint256 nonce;
    }

    /// @dev g, v dan gift terbaca di `unit(galeri, nomor)`.
    event Dibeli(address indexed galeri, uint256 indexed nomor, address indexed pembeli, uint256 harga, uint256 dibayar, uint256 cadangan, uint256 nonce);
    event Pindah(address indexed galeri, uint256 indexed nomor, address indexed ke, uint8 urutan);
    event Gugur(address indexed galeri, uint256 indexed nomor, uint256 cadangan, bool lunas);
    event UtangGugurLunas(address indexed galeri, uint256 indexed nomor, uint256 cadangan);
    event Ditebus(address indexed galeri, uint256 indexed nomor, address indexed penjual, uint256 dibayar);
    event Terdaftar(address indexed member);
    event GaleriDidaftar(address indexed galeri);
    event PenandaTangan(address indexed baru);
    event Jeda(bool beli, bool buyback);

    error BukanOwner();
    error BukanGaleri();
    error Dijeda();
    error KutipanTidakSah();
    error Kedaluwarsa();
    error NonceTerpakai();
    error PersenTidakSah();
    error BagianOwnerNegatif();
    error SudahTerjual();
    error TidakBisaBuyback();
    error BelumTerdaftar();
    error TidakAdaUtang();

    constructor(address usdc, address buyback, address owner_, address museum, address penanda, uint256 gMaks)
        EIP712("AXTO Kas NFT", "3")
    {
        require(usdc != address(0) && buyback != address(0) && owner_ != address(0) && museum != address(0) && penanda != address(0), "alamat");
        require(buyback != owner_ && museum != buyback && museum != owner_, "alamat");
        require(gMaks >= G_MIN && gMaks < BPS, "gMaks");
        USDC = IERC20(usdc);
        BUYBACK = buyback;
        OWNER = owner_;
        MUSEUM = museum;
        G_MAKS = gMaks;
        penandaTangan = penanda;
    }

    modifier hanyaOwner() {
        if (msg.sender != OWNER) revert BukanOwner();
        _;
    }

    // ------------------------------------------------------------------ admin (Owner)

    function daftarGaleri(address g) external hanyaOwner {
        if (IGaleriMuseum(g).KAS() != address(this)) revert BukanGaleri();
        galeri[g] = true;
        emit GaleriDidaftar(g);
    }

    function gantiPenandaTangan(address baru) external hanyaOwner {
        require(baru != address(0), "alamat");
        penandaTangan = baru;
        emit PenandaTangan(baru);
    }

    function setJeda(bool beli_, bool buyback_) external hanyaOwner {
        jedaBeli = beli_;
        jedaBuyback = buyback_;
        emit Jeda(beli_, buyback_);
    }

    // ------------------------------------------------------------------ member

    /// @notice Mendaftarkan wallet pengirim sebagai member (syarat buyback). Tidak memindahkan NFT apa pun.
    function daftar() external {
        terdaftar[msg.sender] = true;
        emit Terdaftar(msg.sender);
    }

    // ------------------------------------------------------------------ beli

    /// @notice Rincian uang sebuah kutipan: yang dibayar pembeli, cadangan BuyBack, bagian Owner.
    function rincian(uint256 harga, uint16 g, uint16 v, bool gift) public view returns (uint256 dibayar, uint256 cadangan, uint256 keOwner) {
        if (v > BPS) revert PersenTidakSah();
        dibayar = (harga * (BPS - v)) / BPS;
        if (gift) return (dibayar, 0, dibayar);
        if (g < G_MIN || g > G_MAKS) revert PersenTidakSah();
        cadangan = (harga * (g - FEE_BPS)) / BPS;
        if (dibayar < cadangan) revert BagianOwnerNegatif();
        keOwner = dibayar - cadangan;
    }

    function hashKutipan(Kutipan calldata k) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(KUTIPAN_TYPEHASH, k.pembeli, k.galeri, k.nomor, k.harga, k.g, k.v, k.gift, k.batas, k.nonce)));
    }

    function beli(Kutipan calldata k, bytes calldata tandaTangan) external nonReentrant {
        if (jedaBeli) revert Dijeda();
        if (!galeri[k.galeri]) revert BukanGaleri();
        if (k.pembeli != msg.sender) revert KutipanTidakSah();
        if (block.timestamp > k.batas) revert Kedaluwarsa();
        if (nonceTerpakai[k.nonce]) revert NonceTerpakai();
        if (ECDSA.recover(hashKutipan(k), tandaTangan) != penandaTangan) revert KutipanTidakSah();
        require(k.harga <= type(uint96).max && k.harga > 0, "harga");
        nonceTerpakai[k.nonce] = true;

        IGaleriMuseum gal = IGaleriMuseum(k.galeri);
        bool sudahAda = gal.ada(k.nomor);
        Unit storage u = _unit[k.galeri][k.nomor];
        // karya baru, atau karya hasil buyback yang kini dipegang wallet museum
        if (sudahAda && (gal.ownerOf(k.nomor) != MUSEUM || u.status == Status.Aktif || u.status == Status.GugurUtang)) revert SudahTerjual();

        (uint256 dibayar, uint256 cadangan, uint256 keOwner) = rincian(k.harga, k.g, k.v, k.gift);
        _unit[k.galeri][k.nomor] = Unit({
            harga: uint96(k.harga),
            cadangan: uint96(cadangan),
            g: k.gift ? 0 : k.g,
            v: k.v,
            ke: 1,
            status: k.gift ? Status.Gift : Status.Aktif,
            pemegang: msg.sender
        });

        if (cadangan > 0) USDC.safeTransferFrom(msg.sender, BUYBACK, cadangan);
        if (keOwner > 0) USDC.safeTransferFrom(msg.sender, OWNER, keOwner);

        _memindah = true;
        if (sudahAda) gal.transferFrom(MUSEUM, msg.sender, k.nomor);
        else gal.cetak(msg.sender, k.nomor);
        _memindah = false;

        emit Dibeli(k.galeri, k.nomor, msg.sender, k.harga, dibayar, cadangan, k.nonce);
    }

    // ------------------------------------------------------------------ estafet (dipanggil galeri pada SETIAP perpindahan)

    function pindah(address dari, address ke, uint256 nomor) external {
        if (!galeri[msg.sender]) revert BukanGaleri();
        if (_memindah || dari == address(0) || ke == address(0) || dari == ke) return;
        if (ke == address(this) || dari == address(this)) return; // buyback: dicatat di onERC721Received
        Unit storage u = _unit[msg.sender][nomor];
        if (u.status != Status.Aktif) return;
        u.pemegang = ke;
        if (u.ke < 3) {
            u.ke += 1;
            emit Pindah(msg.sender, nomor, ke, u.ke);
            return;
        }
        // Address ke-4: hak gugur permanen, cadangan ke Owner sekarang juga
        u.ke = 4;
        emit Pindah(msg.sender, nomor, ke, 4);
        bool lunas = _tarikCadangan(u.cadangan);
        u.status = lunas ? Status.Gugur : Status.GugurUtang;
        emit Gugur(msg.sender, nomor, u.cadangan, lunas);
    }

    /// @notice Melunasi pengiriman cadangan unit yang gugur saat izin wallet BuyBack sedang kurang. Siapa saja boleh.
    function selesaikanGugur(address gal, uint256 nomor) external nonReentrant {
        Unit storage u = _unit[gal][nomor];
        if (u.status != Status.GugurUtang) revert TidakAdaUtang();
        u.status = Status.Gugur;
        USDC.safeTransferFrom(BUYBACK, OWNER, u.cadangan);
        emit UtangGugurLunas(gal, nomor, u.cadangan);
    }

    /// @dev Tidak pernah membatalkan perpindahan: kegagalan koin hanya dicatat sebagai utang.
    function _tarikCadangan(uint256 jumlah) private returns (bool) {
        if (jumlah == 0) return true;
        (bool ok, bytes memory r) = address(USDC).call(abi.encodeCall(IERC20.transferFrom, (BUYBACK, OWNER, jumlah)));
        return ok && (r.length == 0 || abi.decode(r, (bool)));
    }

    // ------------------------------------------------------------------ buyback

    function onERC721Received(address, address dari, uint256 nomor, bytes calldata) external nonReentrant returns (bytes4) {
        if (!galeri[msg.sender]) revert BukanGaleri();
        if (jedaBuyback) revert Dijeda();
        Unit storage u = _unit[msg.sender][nomor];
        if (u.status != Status.Aktif || u.ke > 3 || u.pemegang != dari) revert TidakBisaBuyback();
        if (!terdaftar[dari]) revert BelumTerdaftar();
        u.status = Status.Ditebus;
        USDC.safeTransferFrom(BUYBACK, dari, u.cadangan);
        IGaleriMuseum(msg.sender).transferFrom(address(this), MUSEUM, nomor);
        emit Ditebus(msg.sender, nomor, dari, u.cadangan);
        return IERC721Receiver.onERC721Received.selector;
    }

    /// @notice NFT yang terkirim ke kas tanpa `safeTransferFrom` (jadi bukan permintaan buyback) bisa diambil kembali oleh
    ///  pemegangnya; perpindahan ini tidak menambah urutan pemegang.
    function ambilKembali(address gal, uint256 nomor) external nonReentrant {
        if (!galeri[gal]) revert BukanGaleri();
        Unit storage u = _unit[gal][nomor];
        if (IGaleriMuseum(gal).ownerOf(nomor) != address(this) || u.pemegang != msg.sender) revert TidakBisaBuyback();
        IGaleriMuseum(gal).transferFrom(address(this), msg.sender, nomor);
    }

    // ------------------------------------------------------------------ baca

    function unit(address gal, uint256 nomor) external view returns (Unit memory) {
        return _unit[gal][nomor];
    }

    /// @notice Nilai buyback yang bisa diterima pemegang sekarang (0 = tidak bisa: gift, gugur, sudah ditebus, belum ada).
    function nilaiBuyback(address gal, uint256 nomor) external view returns (uint256) {
        Unit memory u = _unit[gal][nomor];
        return u.status == Status.Aktif && u.ke <= 3 ? u.cadangan : 0;
    }
}
